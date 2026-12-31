// Shows your Storage Share files in File Explorer, the same way OneDrive does: every file is listed with its real size and date,
// but it isn't on the disk. When you open one, Windows asks this helper for the part it needs, and it comes from the app.
// Windows compiles this by itself with the C# compiler it already has, so nothing gets downloaded. (That compiler only knows C# 5.)
//
//   Drive.exe <folder> <address>    shows the files. The list comes in on stdin, and it stops when stdin closes.
//   Drive.exe remove <folder>       takes our files out of the folder and gives it back to Windows
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class Drive {
  const string DLL = "cldapi.dll";
  const int BLOCK = 4096, CHUNK = 256 * 4096;

  /* ---- what cfapi.h calls these */

  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct Registration { public uint Size; public string Name, Version; public IntPtr RootIdentity; public uint RootIdentityLength; public IntPtr FileIdentity; public uint FileIdentityLength; public Guid Provider; }
  [StructLayout(LayoutKind.Sequential)] struct Policies { public uint Size; public ushort Hydration, HydrationExtra, Population, PopulationExtra; public uint InSync, HardLink, Management; }
  [StructLayout(LayoutKind.Sequential)] struct Callback { public uint Type; public IntPtr Call; }
  [StructLayout(LayoutKind.Sequential)] struct Info { public uint Size; public long Connection; public IntPtr Context, VolumeGuid, VolumeDos; public uint Serial; public long RootId; public IntPtr RootIdentity; public uint RootIdentityLength; public long FileId, FileSize; public IntPtr Identity; public uint IdentityLength; public IntPtr Path; public long Transfer; public byte Priority; public IntPtr Correlation, Process; public long Request; }
  [StructLayout(LayoutKind.Sequential)] struct Operation { public uint Size, Type; public long Connection, Transfer; public IntPtr Correlation, Status; public long Request; }
  [StructLayout(LayoutKind.Explicit, Size = 40)] struct TransferData { [FieldOffset(0)] public uint Size; [FieldOffset(8)] public uint Flags; [FieldOffset(12)] public int Status; [FieldOffset(16)] public IntPtr Buffer; [FieldOffset(24)] public long Offset; [FieldOffset(32)] public long Length; }
  [StructLayout(LayoutKind.Sequential)] struct Basic { public long Created, Accessed, Written, Changed; public uint Attributes; }
  [StructLayout(LayoutKind.Sequential)] struct Placeholder { public IntPtr Name; public Basic Dates; public long FileSize; public IntPtr Identity; public uint IdentityLength, Flags; public int Result; public long Usn; }
  delegate void OnCall(IntPtr info, IntPtr parameters);

  [DllImport(DLL, CharSet = CharSet.Unicode)] static extern int CfRegisterSyncRoot(string path, ref Registration registration, ref Policies policies, uint flags);
  [DllImport(DLL, CharSet = CharSet.Unicode)] static extern int CfUnregisterSyncRoot(string path);
  [DllImport(DLL, CharSet = CharSet.Unicode)] static extern int CfConnectSyncRoot(string path, [In] Callback[] table, IntPtr context, uint flags, out long key);
  [DllImport(DLL)] static extern int CfDisconnectSyncRoot(long key);
  [DllImport(DLL, CharSet = CharSet.Unicode)] static extern int CfCreatePlaceholders(string folder, [In, Out] Placeholder[] list, uint count, uint flags, out uint done);
  [DllImport(DLL)] static extern int CfExecute(ref Operation operation, ref TransferData data);
  [DllImport(DLL)] static extern int CfReportProviderProgress(long connection, long transfer, long total, long completed);
  [DllImport(DLL)] static extern int CfGetPlaceholderInfo(IntPtr file, int kind, [Out] byte[] info, uint length, out uint got);
  [DllImport(DLL, CharSet = CharSet.Unicode)] static extern int CfOpenFileWithOplock(string path, uint flags, out IntPtr handle);
  [DllImport(DLL)] static extern void CfCloseHandle(IntPtr handle);
  [DllImport(DLL)] static extern int CfDehydratePlaceholder(IntPtr handle, long from, long length, uint flags, IntPtr overlapped);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr CreateFileW(string path, uint access, uint share, IntPtr security, uint how, uint flags, IntPtr template);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);

  static string root, address;
  static long connection;
  static OnCall fetch; // kept here so it isn't cleaned up while Windows still uses it
  static readonly object talking = new object();
  static void Say(string text) { lock (talking) { byte[] line = Encoding.UTF8.GetBytes(text.Replace('\r', ' ').Replace('\n', ' ') + "\n"); Stream o = Console.OpenStandardOutput(); o.Write(line, 0, line.Length); o.Flush(); } }
  static void Check(int result, string what) { if (result < 0) throw new Exception(what + " (0x" + result.ToString("X8") + ")"); }

  static int Main(string[] args) {
    try {
      if (args.Length == 2 && args[0] == "remove") { root = args[1]; Match(new List<Item>()); Check(CfUnregisterSyncRoot(root), "Windows wouldn't let go of the folder"); Say("removed"); return 0; }
      if (args.Length != 2) { Say("no It needs a folder and an address"); return 1; }
      root = args[0]; address = args[1];
      ServicePointManager.DefaultConnectionLimit = 16;
      Directory.CreateDirectory(root);
      Register();
      fetch = Fetch;
      Callback[] table = { new Callback { Type = 0, Call = Marshal.GetFunctionPointerForDelegate(fetch) }, new Callback { Type = 0xFFFFFFFF, Call = IntPtr.Zero } };
      Check(CfConnectSyncRoot(root, table, IntPtr.Zero, 8, out connection), "Windows couldn't connect the folder"); // 8: this program can never make Windows ask it for a file it is waiting on itself
    } catch (Exception fail) { Say("no " + fail.Message); return 1; }
    Say("ready");
    Timer free = new Timer(delegate { FreeUp(); }, null, 600000, 600000);
    StreamReader lines = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false));
    List<Item> list = null;
    for (string line = lines.ReadLine(); line != null; line = lines.ReadLine()) {
      string[] part = line.Split('\t');
      if (part[0] == "list") list = new List<Item>();
      else if (part[0] == "file" && part.Length == 5 && list != null) list.Add(new Item { Id = part[1], Size = long.Parse(part[2]), Time = long.Parse(part[3]), Path = part[4].Replace('/', '\\') });
      else if (part[0] == "end" && list != null) { Match(list); list = null; Say("listed"); }
      else if (part[0] == "free") { FreeUp(); Say("freed"); }
    }
    free.Dispose();
    CfDisconnectSyncRoot(connection);
    return 0;
  }

  static void Register() {
    Registration r = new Registration { Name = "Storage Share", Version = "1", Provider = new Guid("7d1f5c0e-3b64-4c56-9a53-5f0c6f1f2a71") };
    r.Size = (uint)Marshal.SizeOf(typeof(Registration));
    // Partial: starts with the part something reads. Windows may keep getting the rest while the file is open. 2: Windows doesn't have to store them. 4: Windows may throw them out when the disk gets full. Population 3: we always list every file ourselves.
    Policies p = new Policies { Hydration = 0, HydrationExtra = 2 | 4, Population = 3 };
    p.Size = (uint)Marshal.SizeOf(typeof(Policies));
    int first = CfRegisterSyncRoot(root, ref r, ref p, 2);
    if (first < 0) { int again = CfRegisterSyncRoot(root, ref r, ref p, 1 | 2); if (again < 0) throw new Exception("Windows couldn't set up the folder (0x" + first.ToString("X8") + ", 0x" + again.ToString("X8") + ")"); }
  }

  /* ---- making the folder match the list */

  class Item { public string Id, Path; public long Size, Time; }
  class Ours { public string Id; public long Stored, Changed; public int Pin, InSync; } // Stored: bytes on this disk

  // What Windows knows about one of our files, or null if it's a normal file that somebody put there.
  static Ours Look(string path) {
    IntPtr h = CreateFileW(Long(path), 0x80, 7, IntPtr.Zero, 3, 0x02000000, IntPtr.Zero); // only looks at it, so nothing gets fetched
    if (h == new IntPtr(-1)) return null;
    try {
      byte[] b = new byte[60 + 4096]; uint got;
      int result = CfGetPlaceholderInfo(h, 1, b, (uint)b.Length, out got);
      if (result < 0) { if (result != unchecked((int)0x80070178)) Say("skip " + path + ": Windows wouldn't say what it is (0x" + result.ToString("X8") + ")"); return null; } // that number means it's a normal file
      int length = BitConverter.ToInt32(b, 56);
      return new Ours { Stored = BitConverter.ToInt64(b, 0), Changed = BitConverter.ToInt64(b, 16), Pin = BitConverter.ToInt32(b, 32), InSync = BitConverter.ToInt32(b, 36), Id = length > 0 && length <= 4096 ? Encoding.UTF8.GetString(b, 60, length) : "" };
    } finally { CloseHandle(h); }
  }
  static string Long(string path) { return path.StartsWith("\\\\") ? path : "\\\\?\\" + path; }
  static IEnumerable<string> Files(string folder) {
    string[] files = new string[0], folders = new string[0];
    try { files = Directory.GetFiles(folder); folders = Directory.GetDirectories(folder); } catch (Exception) { }
    foreach (string f in files) yield return f;
    foreach (string d in folders) foreach (string f in Files(d)) yield return f;
  }

  static void Match(List<Item> list) {
    Dictionary<string, Item> want = new Dictionary<string, Item>(StringComparer.OrdinalIgnoreCase);
    foreach (Item i in list) want[Path.Combine(root, i.Path)] = i;
    foreach (string path in new List<string>(Files(root))) {
      Ours ours = Look(path); Item item;
      if (ours == null) { want.Remove(path); continue; } // not ours, so it's never touched
      if (want.TryGetValue(path, out item) && item.Id == ours.Id) { want.Remove(path); continue; }
      if (ours.Changed > 0 || ours.InSync != 1) { want.Remove(path); continue; } // somebody saved something in it
      try {
        File.SetAttributes(path, FileAttributes.Normal); File.Delete(path);
        for (string up = Path.GetDirectoryName(path); up.Length > root.Length && Directory.GetFileSystemEntries(up).Length == 0; up = Path.GetDirectoryName(up)) Directory.Delete(up);
      } catch (Exception fail) { Say("skip " + path + ": " + fail.Message); want.Remove(path); }
    }
    foreach (KeyValuePair<string, Item> one in want) try { Create(one.Key, one.Value); } catch (Exception fail) { Say("skip " + one.Key + ": " + fail.Message); }
  }

  static void Create(string path, Item item) {
    string folder = Path.GetDirectoryName(path); Directory.CreateDirectory(folder);
    byte[] id = Encoding.UTF8.GetBytes(item.Id); long time = DateTime.UtcNow.ToFileTimeUtc();
    try { time = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddMilliseconds(item.Time).ToFileTimeUtc(); } catch (ArgumentOutOfRangeException) { }
    IntPtr name = Marshal.StringToHGlobalUni(Path.GetFileName(path)), identity = Marshal.AllocHGlobal(id.Length);
    try {
      Marshal.Copy(id, 0, identity, id.Length);
      Placeholder[] p = { new Placeholder { Name = name, FileSize = item.Size, Identity = identity, IdentityLength = (uint)id.Length, Flags = 2, Dates = new Basic { Created = time, Accessed = time, Written = time, Changed = time, Attributes = 1 } } }; // 2: it's up to date. 1: read only.
      uint done; Check(CfCreatePlaceholders(folder, p, 1, 0, out done), "Windows couldn't show it"); Check(p[0].Result, "Windows couldn't show it");
    } finally { Marshal.FreeHGlobal(name); Marshal.FreeHGlobal(identity); }
  }

  // Files you opened may have been kept on the disk. Takes that space back, except for ones you told Windows to always keep.
  static void FreeUp() {
    foreach (string path in new List<string>(Files(root))) try {
      Ours ours = Look(path);
      if (ours == null || ours.Stored == 0 || ours.Changed > 0 || ours.InSync != 1 || ours.Pin == 1) continue;
      File.SetAttributes(path, File.GetAttributes(path) & ~FileAttributes.ReadOnly);
      try {
        IntPtr h;
        int result = CfOpenFileWithOplock(path, 1 | 2, out h);
        if (result < 0) { Say("skip " + path + ": it's open somewhere (0x" + result.ToString("X8") + ")"); continue; }
        try { result = CfDehydratePlaceholder(h, 0, -1, 0, IntPtr.Zero); } finally { CfCloseHandle(h); }
        if (result < 0) Say("skip " + path + ": it couldn't be freed up (0x" + result.ToString("X8") + ")");
      } finally { File.SetAttributes(path, File.GetAttributes(path) | FileAttributes.ReadOnly); }
    } catch (Exception fail) { Say("skip " + path + ": " + fail.Message); }
  }

  /* ---- somebody opened a file */

  static void Fetch(IntPtr info, IntPtr parameters) {
    try { // these only live until this returns, so copy what's needed
      Info i = (Info)Marshal.PtrToStructure(info, typeof(Info));
      byte[] id = new byte[i.IdentityLength]; Marshal.Copy(i.Identity, id, 0, id.Length);
      long from = Marshal.ReadInt64(parameters, 16), length = Marshal.ReadInt64(parameters, 24);
      ThreadPool.QueueUserWorkItem(delegate { Send(i, Encoding.UTF8.GetString(id), from, length); });
    } catch (Exception fail) { Say("skip a read: " + fail.Message); }
  }

  static int Give(Info i, IntPtr buffer, long offset, long length, int status) {
    Operation o = new Operation { Type = 0, Connection = i.Connection, Transfer = i.Transfer, Request = i.Request }; o.Size = (uint)Marshal.SizeOf(typeof(Operation));
    TransferData d = new TransferData { Size = 40, Status = status, Buffer = buffer, Offset = offset, Length = length };
    return CfExecute(ref o, ref d);
  }

  static void Send(Info i, string id, long from, long length) {
    long end = Math.Min(i.FileSize, (from + length + BLOCK - 1) / BLOCK * BLOCK), at = from / BLOCK * BLOCK; // Windows wants whole blocks, except at the end of the file
    byte[] buffer = new byte[CHUNK]; GCHandle pin = GCHandle.Alloc(buffer, GCHandleType.Pinned);
    Timer awake = new Timer(delegate { CfReportProviderProgress(i.Connection, i.Transfer, i.FileSize, Interlocked.Read(ref at)); }, null, 15000, 15000); // Windows gives up after 60 seconds of silence, and a far away friend can be slower than that
    try {
      HttpWebRequest q = (HttpWebRequest)WebRequest.Create(address + Uri.EscapeDataString(id));
      q.Proxy = null; q.Timeout = q.ReadWriteTimeout = 600000; q.AddRange(at, end - 1);
      using (WebResponse r = q.GetResponse()) using (Stream s = r.GetResponseStream()) while (at < end) {
        int need = (int)Math.Min(CHUNK, end - at), have = 0;
        while (have < need) { int n = s.Read(buffer, have, need - have); if (n <= 0) throw new IOException("It stopped halfway"); have += n; }
        int result = Give(i, pin.AddrOfPinnedObject(), at, need, 0);
        if (result < 0) { Say("stop " + id + " 0x" + result.ToString("X8")); return; } // whoever opened it closed it again
        Interlocked.Add(ref at, need);
      }
    } catch (Exception fail) {
      Say("fail " + id + ": " + fail.Message);
      int result = at < end ? Give(i, IntPtr.Zero, at, end - at, unchecked((int)0xC0000001)) : 0; // so the program that opened it hears right away that it didn't work
      if (result < 0) Say("skip " + id + ": Windows didn't take no for an answer (0x" + result.ToString("X8") + ")");
    } finally { awake.Dispose(); pin.Free(); }
  }
}
