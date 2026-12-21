import Cocoa
import WebKit
import UniformTypeIdentifiers

@main
@MainActor final class Exhibit: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    var window: NSWindow!
    var web: WKWebView!
    let page = Bundle.main.url(forResource: "City", withExtension: "html")!
    static func main() {
        let app = NSApplication.shared
        let delegate = Exhibit()
        app.delegate = delegate
        app.setActivationPolicy(.regular)
        withExtendedLifetime(delegate) { app.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let bar = NSMenu()
        let items = NSMenu()
        bar.addItem(withTitle: "Bharat 2050", action: nil, keyEquivalent: "").submenu = items
        items.addItem(withTitle: "About Bharat 2050", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        items.addItem(.separator())
        items.addItem(withTitle: "Hide Bharat 2050", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        items.addItem(withTitle: "Quit Bharat 2050", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let edit = NSMenu(title: "Edit")
        bar.addItem(withTitle: "Edit", action: nil, keyEquivalent: "").submenu = edit
        for (title, key) in [("Cut","x"), ("Copy","c"), ("Paste","v"), ("Select All","a")] {
            edit.addItem(withTitle: title, action: NSSelectorFromString(key == "a" ? "selectAll:" : title.lowercased()+":"), keyEquivalent: key)
        }
        let view = NSMenu(title: "Window")
        bar.addItem(withTitle: "Window", action: nil, keyEquivalent: "").submenu = view
        view.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        view.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        view.addItem(withTitle: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f").keyEquivalentModifierMask = [.control, .command]
        NSApp.mainMenu = bar
        let available = NSScreen.main!.visibleFrame
        let size = NSSize(width: min(1480, available.width-32),height: min(950,available.height-62))
        window = NSWindow(contentRect: NSRect(origin: .zero, size: size), styleMask:[.titled,.closable,.miniaturizable,.resizable], backing:.buffered,defer:false)
        window.title = "Bharat 2050  ·  Coimbatore, Tamil Nadu"
        window.appearance = NSAppearance(named:.darkAqua)
        window.isReleasedWhenClosed = false
        window.contentMinSize = NSSize(width: 880, height: 590)
        window.center()
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        for name in ["localFile", "fullScreen"] { config.userContentController.add(self,name:name) }
        web = WKWebView(frame: NSRect(origin: .zero, size:size), configuration:config)
        web.uiDelegate = self
        web.navigationDelegate = self
        web.autoresizingMask = [.width,.height]
        window.contentView = web
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true)
        web.loadFileURL(page,allowingReadAccessTo:page)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(navigationAction.request.url?.standardizedFileURL == page.standardizedFileURL ? .allow : .cancel)
    }
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let chooser = NSOpenPanel()
        chooser.allowedContentTypes = [.png,.jpeg]
        chooser.beginSheetModal(for:window){ result in completionHandler(result == .OK ? chooser.urls : nil) }
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame else { return }
        if message.name == "fullScreen" {window.toggleFullScreen(nil); return}
        guard let body = message.body as? [String:String], let name = body["name"], let data = body["data"],
              name.range(of:"^Coimbatore-[0-9]{4}-(report[.]html|city[.]png|simulation[.]csv|research[.]json)$", options:.regularExpression) != nil else {return}
        let payload: Data
        if name.hasSuffix(".png") {
            guard let decoded = Data(base64Encoded: String(data.dropFirst("data:image/png;base64,".count))) else {return}
            payload = decoded
        } else {payload = Data(data.utf8)}
        #if SMOKE
        print(name, payload.count)
        if payload.count < 256 {exit(2)}
        if name.hasSuffix(".png") {exit(0)}
        return
        #else
        let save = NSSavePanel()
        save.nameFieldStringValue = name
        save.allowedContentTypes = [name.hasSuffix(".png") ? .png : (name.hasSuffix(".csv") ? .commaSeparatedText : (name.hasSuffix(".json") ? .json : .html))]
        save.beginSheetModal(for: window) { result in
            if result == .OK, let url = save.url {
                do {try payload.write(to: url, options: .atomic)}
                catch {NSApp.presentError(error)}
            }
        }
        #endif
    }
    #if SMOKE
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        Task {
            do {
                try await Task.sleep(nanoseconds:1_900_000_000)
                let first = try await webView.evaluateJavaScript("""
                (()=>{const c=document.querySelector('canvas');
                  const q=k=>document.querySelector('[data-do="'+k+'"]').click();
                  if(!c || !c.getContext('webgl2') || c.toDataURL().length<50000) throw Error('No rendered city');
                  q('cinema');
                  if(document.getElementById('map').clientWidth!==window.innerWidth || !document.getElementById('leaveCinema').offsetWidth) throw Error('Cinema layout');
                  document.getElementById('leaveCinema').click();
                  if(!document.querySelector('header').offsetWidth) throw Error('Cinema exit');
                  q('compare');
                  if(document.getElementById('year').textContent!=='2050'|| !document.querySelector('[data-stat=score] td:last-child').textContent.startsWith('+')) throw Error('Compare indicators');
                  const handle=document.getElementById('divider');
                  handle.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));
                  if(handle.getAttribute('aria-valuenow')!=='51') throw Error('Compare divider');
                  q('reset');
                  if(!document.querySelector('.baseNote'))throw Error('Baseline explanation');
                  q('back');
                  q('policy');q('future');q('optimize');
                  q('lab');
                  const lab=k=>document.querySelector('[data-l="'+k+'"]').click();
                  if(document.querySelectorAll('#lab .labrow .accent').length!==6)throw Error('Lab checks');
                  lab('export');lab('tab:3');lab('search');
                  return [c.width,c.height,document.querySelector('#year').textContent, navigator.onLine].join(' ');
                })()
                """)
                print("Rendered",first as Any)
                for _ in 0..<60 {
                    try await Task.sleep(nanoseconds:500_000_000)
                    if (try await webView.evaluateJavaScript("!!document.querySelector('[data-do=apply]') && !!document.querySelector('[data-l=trial]')") as? Bool) == true {
                        print("Optimizer complete")
                        _ = try await webView.evaluateJavaScript("document.querySelector('[data-l=quit]').click();['apply','report','reportHTML','csv','snapshot'].forEach(k=>document.querySelector('[data-do='+k+']').click())")
                        return
                    }
                }
                print("Worker timeout");exit(3)
            } catch { print(error);exit(1) }
        }
    }
    #endif
}
