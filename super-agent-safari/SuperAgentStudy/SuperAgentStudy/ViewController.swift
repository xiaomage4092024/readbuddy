//
//  ViewController.swift
//  SuperAgentStudy
//
//  Created by 马晶冰 on 2026/11/11.
//

import Cocoa
import SafariServices
import WebKit

let extensionBundleIdentifier = "com.bandu.reader.Extension"

class ViewController: NSViewController, WKNavigationDelegate, WKScriptMessageHandler {

    @IBOutlet var webView: WKWebView!

    override func viewDidLoad() {
        super.viewDidLoad()

        self.webView.navigationDelegate = self

        self.webView.configuration.userContentController.add(self, name: "controller")

        self.webView.loadFileURL(Bundle.main.url(forResource: "Main", withExtension: "html")!, allowingReadAccessTo: Bundle.main.resourceURL!)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        SFSafariExtensionManager.getStateOfSafariExtension(withIdentifier: extensionBundleIdentifier) { (state, error) in
            guard let state = state, error == nil else {
                // Insert code to inform the user that something went wrong.
                return
            }

            DispatchQueue.main.async {
                if #available(macOS 13, *) {
                    webView.evaluateJavaScript("show(\(state.isEnabled), true)")
                } else {
                    webView.evaluateJavaScript("show(\(state.isEnabled), false)")
                }
            }
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let action = message.body as? String else {
            return
        }

        if action == "open-privacy" {
            guard let url = URL(string: "https://readbuddy-privacy.xiaomage4092024.chatgpt.site/") else { return }
            if !NSWorkspace.shared.open(url) {
                let alert = NSAlert()
                alert.messageText = "无法打开隐私政策 / Unable to open Privacy Policy"
                alert.informativeText = "请在浏览器中打开 / Open in your browser: https://readbuddy-privacy.xiaomage4092024.chatgpt.site/"
                alert.runModal()
            }
            return
        }

        guard action == "open-preferences" else {
            return
        }

        SFSafariApplication.showPreferencesForExtension(withIdentifier: extensionBundleIdentifier) { error in
            DispatchQueue.main.async {
                NSApplication.shared.terminate(nil)
            }
        }
    }

}
