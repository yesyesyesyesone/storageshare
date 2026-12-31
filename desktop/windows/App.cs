// Storage Share as a Windows app: a window for the page, with the engine running behind it and the beaker next to the clock.
// Closing the window keeps it running so friends can still reach their files. Quit, on the beaker's menu, stops it.
// It's made with the C# compiler Windows already has, which only knows C# 5.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class App {
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int how);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);

  static Process engine, window;
  static string address, heard = "";
  static bool quitting;
  static Control main; // never shown. It's how other threads reach this one.
  static NotifyIcon tray;

  [STAThread] static void Main() {
    bool first;
    using (Mutex one = new Mutex(true, "Storage Share is open", out first))
    using (EventWaitHandle knock = new EventWaitHandle(false, EventResetMode.AutoReset, "Storage Share show yourself")) {
      if (!first) { knock.Set(); return; } // it's open already, so that one shows its window
      Application.EnableVisualStyles();
      main = new Control(); IntPtr made = main.Handle;
      tray = new NotifyIcon { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath), Text = "Storage Share", Visible = true };
      tray.ContextMenu = new ContextMenu(new MenuItem[] { new MenuItem("Open Storage Share", delegate { Open(); }), new MenuItem("Quit", delegate { Quit(); }) });
      tray.MouseClick += delegate(object from, MouseEventArgs e) { if (e.Button == MouseButtons.Left) Open(); };
      ThreadPool.RegisterWaitForSingleObject(knock, delegate { Soon(Open); }, null, -1, false);
      SystemEvents.SessionEnding += delegate { Soon(Quit); };
      if (Start()) Application.Run();
      tray.Visible = false; tray.Dispose();
      GC.KeepAlive(one);
    }
  }
  static void Soon(MethodInvoker what) { try { main.BeginInvoke(what); } catch (InvalidOperationException) { } } // it's closing

  /* ---- the engine */

  static bool Start() {
    string here = Path.GetDirectoryName(Application.ExecutablePath);
    ProcessStartInfo how = new ProcessStartInfo(Path.Combine(here, "node.exe"), "\"" + Path.Combine(here, "app", "engine", "start.mjs") + "\" --app") { UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8 };
    engine = new Process { StartInfo = how, EnableRaisingEvents = true };
    DataReceivedEventHandler hear = delegate(object from, DataReceivedEventArgs e) { if (e.Data != null) { string line = e.Data; Soon(delegate { Hear(line); }); } };
    engine.OutputDataReceived += hear; engine.ErrorDataReceived += hear;
    engine.Exited += delegate { engine.WaitForExit(); Soon(Stopped); }; // waits for its last words too
    try { engine.Start(); } catch (Exception fail) { MessageBox.Show(fail.Message, "Storage Share couldn't start"); return false; }
    engine.BeginOutputReadLine(); engine.BeginErrorReadLine();
    return true;
  }
  static void Hear(string line) {
    heard = heard + line + "\n"; if (heard.Length > 4000) heard = heard.Substring(heard.Length - 4000);
    Match found = Regex.Match(line, @"at (http://localhost:\d+)$");
    if (address == null && found.Success) { address = found.Groups[1].Value; Open(); }
  }
  static void Stopped() {
    if (!quitting && heard.Contains("already open at")) return; // another one is running, and the window shows that one
    if (!quitting && (engine.ExitCode != 0 || address == null)) MessageBox.Show(heard.Trim(), "Storage Share stopped");
    if (window != null && !window.HasExited) try { window.CloseMainWindow(); } catch (InvalidOperationException) { }
    Application.Exit();
  }
  // Lets it finish what it's writing first.
  static void Quit() {
    if (quitting) return;
    quitting = true; tray.Visible = false;
    if (engine.HasExited) { Stopped(); return; }
    System.Windows.Forms.Timer late = new System.Windows.Forms.Timer { Interval = 10000 };
    late.Tick += delegate { late.Stop(); try { if (!engine.HasExited) engine.Kill(); } catch (Exception) { } }; // stuck: files being saved are safe, they get cleaned up next time
    late.Start();
    try { engine.StandardInput.Close(); } catch (IOException) { }
  }

  /* ---- the window. Every Windows 10 and 11 has Edge, which can show a page as an app. */

  static void Open() {
    if (address == null || quitting) return; // it opens by itself once it's ready
    if (window != null && !window.HasExited) {
      window.Refresh(); IntPtr there = window.MainWindowHandle;
      if (there != IntPtr.Zero) { if (IsIconic(there)) ShowWindow(there, 9); SetForegroundWindow(there); return; }
    }
    string edge = null;
    foreach (RegistryKey root in new RegistryKey[] { Registry.CurrentUser, Registry.LocalMachine }) using (RegistryKey key = root.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe")) if (edge == null && key != null) edge = key.GetValue(null) as string;
    string own = Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA") ?? Path.GetTempPath(), "Storage Share", "Window"); // its own, so it isn't mixed up with your browser
    try {
      if (edge == null || !File.Exists(edge.Trim('"'))) { Process.Start(address); return; }
      Process opened = Process.Start(new ProcessStartInfo(edge.Trim('"'), "--app=" + address + " --user-data-dir=\"" + own + "\" --window-size=1180,820 --no-first-run --no-default-browser-check --disable-background-mode") { UseShellExecute = false });
      if (window == null || window.HasExited) window = opened;
    } catch (Exception fail) { MessageBox.Show(fail.Message + "\n\nYou can also open " + address + " in your browser.", "Storage Share"); }
  }
}
