// Storage Share as a Mac app: a window for the page, with the engine running behind it.
// Closing the window keeps it running so friends can still reach their files. Quitting stops it.
import Cocoa
import WebKit

final class App: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, NSWindowDelegate {
  let engine = Process(), toEngine = Pipe(), fromEngine = Pipe()
  var window: NSWindow!, page: WKWebView!, spinner: NSProgressIndicator!
  var address: URL?, heard = "", quitting = false, waited = false
  var awake: NSObjectProtocol?

  func applicationDidFinishLaunching(_ note: Notification) {
    makeMenu(); makeWindow()
    awake = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "Friends open their files from here") // so macOS doesn't slow it down behind other windows
    start()
  }

  /* ---- the engine */

  // Runs something on the main thread, also while macOS is waiting for the app to finish quitting.
  func soon(_ what: @escaping () -> Void) { RunLoop.main.perform(inModes: [.common, .modalPanel, .eventTracking], block: what); CFRunLoopWakeUp(CFRunLoopGetMain()) }

  // Its own copy of Node if it has one, or else the one on this Mac.
  func node() -> URL? {
    let own = Bundle.main.resourceURL!.appendingPathComponent("node"), places = [own.path, Bundle.main.object(forInfoDictionaryKey: "NodeOnThisMac") as? String, "/opt/homebrew/bin/node", "/usr/local/bin/node"].compactMap { $0 }
    return places.first { FileManager.default.isExecutableFile(atPath: $0) }.map { URL(fileURLWithPath: $0) }
  }
  func start() {
    guard let node = node() else { return fail("Storage Share needs Node.js, and it isn't on this Mac.", "Get it from nodejs.org, then open Storage Share again.") }
    engine.executableURL = node
    engine.arguments = [Bundle.main.resourceURL!.appendingPathComponent("app/engine/start.mjs").path, "--app"]
    engine.currentDirectoryURL = FileManager.default.homeDirectoryForCurrentUser
    engine.standardInput = toEngine; engine.standardOutput = fromEngine; engine.standardError = fromEngine
    fromEngine.fileHandleForReading.readabilityHandler = { [weak self] pipe in
      let data = pipe.availableData
      if data.isEmpty { pipe.readabilityHandler = nil; return }
      self?.soon { self?.hear(String(decoding: data, as: UTF8.self)) }
    }
    engine.terminationHandler = { [weak self] _ in self?.soon { self?.stopped() } }
    do { try engine.run() } catch { fail("Storage Share couldn't start.", error.localizedDescription) }
  }
  func hear(_ text: String) {
    heard = String((heard + text).suffix(4000))
    guard address == nil, let found = heard.range(of: #"at http://localhost:\d+\n"#, options: .regularExpression) else { return }
    address = URL(string: heard[found].dropFirst(3).trimmingCharacters(in: .newlines))
    page.load(URLRequest(url: address!))
  }
  func stopped() {
    if quitting { return NSApp.reply(toApplicationShouldTerminate: true) }
    if !waited { waited = true; DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.stopped() }; return } // its last words can come in a bit later
    if heard.contains("already open at") { return } // another one is running, and the window shows that one
    if address != nil && engine.terminationStatus == 0 { return NSApp.terminate(nil) } // somebody closed it with --quit
    fail("Storage Share stopped.", heard.split(separator: "\n").suffix(6).joined(separator: "\n"))
  }
  func fail(_ title: String, _ why: String) {
    let alert = NSAlert(); alert.messageText = title; alert.informativeText = why; alert.addButton(withTitle: "Quit")
    alert.runModal(); quitting = true; NSApp.terminate(nil)
  }
  // Lets it finish what it's writing and take the drive away first.
  func applicationShouldTerminate(_ app: NSApplication) -> NSApplication.TerminateReply {
    if !engine.isRunning { return .terminateNow }
    if quitting { return .terminateLater }
    quitting = true; window.orderOut(nil)
    try? toEngine.fileHandleForWriting.close()
    let late = Timer(timeInterval: 10, repeats: false) { [engine] _ in if engine.isRunning { kill(engine.processIdentifier, SIGKILL) } } // stuck: files being saved are safe, they get cleaned up next time
    for mode in [RunLoop.Mode.common, .modalPanel] { RunLoop.main.add(late, forMode: mode) }
    return .terminateLater
  }

  /* ---- the window */

  func makeWindow() {
    window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1180, height: 820), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
    window.title = "Storage Share"; window.titleVisibility = .hidden; window.titlebarAppearsTransparent = true
    window.backgroundColor = NSColor(srgbRed: 0xFB / 255, green: 0xFE / 255, blue: 1, alpha: 1); window.appearance = NSAppearance(named: .aqua) // the same as the top of the page
    window.minSize = NSSize(width: 560, height: 560); window.isReleasedWhenClosed = false; window.delegate = self
    page = WKWebView(frame: window.contentView!.bounds, configuration: WKWebViewConfiguration())
    page.autoresizingMask = [.width, .height]; page.navigationDelegate = self; page.uiDelegate = self; page.isHidden = true
    spinner = NSProgressIndicator(frame: NSRect(x: 0, y: 0, width: 32, height: 32)); spinner.style = .spinning; spinner.startAnimation(nil)
    spinner.autoresizingMask = [.minXMargin, .maxXMargin, .minYMargin, .maxYMargin]
    spinner.setFrameOrigin(NSPoint(x: window.contentView!.bounds.midX - 16, y: window.contentView!.bounds.midY - 16))
    window.contentView!.addSubview(page); window.contentView!.addSubview(spinner)
    window.center(); window.setFrameAutosaveName("Main")
    show()
  }
  func show() { window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true) }
  func applicationShouldHandleReopen(_ app: NSApplication, hasVisibleWindows: Bool) -> Bool { show(); return true }
  func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { false }
  func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

  func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) { page.isHidden = false; spinner.removeFromSuperview() }
  func webViewWebContentProcessDidTerminate(_ view: WKWebView) { view.reload() }
  func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) { // only its own page belongs in this window
    if let url = action.request.url, url.host == address?.host, url.port == address?.port { return decisionHandler(.allow) }
    decisionHandler(.cancel)
  }
  func webView(_ view: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) { // "Add a file"
    let panel = NSOpenPanel(); panel.allowsMultipleSelection = parameters.allowsMultipleSelection; panel.canChooseDirectories = false
    panel.beginSheetModal(for: window) { completionHandler($0 == .OK ? panel.urls : nil) }
  }

  func makeMenu() {
    let bar = NSMenu()
    func menu(_ title: String, _ items: [(String, Selector?, String)]) {
      let top = NSMenuItem(), list = NSMenu(title: title)
      for (name, action, key) in items { list.addItem(name.isEmpty ? .separator() : NSMenuItem(title: name, action: action, keyEquivalent: key)) }
      top.submenu = list; bar.addItem(top)
    }
    menu("Storage Share", [("About Storage Share", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), ("", nil, ""), ("Hide Storage Share", #selector(NSApplication.hide(_:)), "h"), ("Quit Storage Share", #selector(NSApplication.terminate(_:)), "q")])
    menu("Edit", [("Undo", Selector(("undo:")), "z"), ("Redo", Selector(("redo:")), "Z"), ("", nil, ""), ("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"), ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a")])
    menu("Window", [("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Close", #selector(NSWindow.performClose(_:)), "w")])
    NSApp.mainMenu = bar; NSApp.windowsMenu = bar.items.last?.submenu
  }
}

@main struct Start {
  static let app = App()
  static func main() {
    NSApplication.shared.delegate = app; NSApplication.shared.setActivationPolicy(.regular)
    #if TEST
    Task { @MainActor in await check(app) }
    #endif
    NSApplication.shared.run()
  }
}
