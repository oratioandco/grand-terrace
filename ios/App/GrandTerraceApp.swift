import AVFoundation
import UIKit
import WebKit

// Thin shell around the offline web build (game/pages/index.html, copied to App/Web by ios/scripts/web.sh).
// No network access and no game logic here: the web game stays the single source until the Unity port replaces it.
@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Game sound follows the silent switch and mixes with the player's own music.
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
        return true
    }

    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: nil, sessionRole: session.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = GameViewController()
        window.makeKeyAndVisible()
        self.window = window
    }

    // A round played with a controller sends no touches, so the screen would dim mid-shot.
    func sceneDidBecomeActive(_ scene: UIScene) { UIApplication.shared.isIdleTimerDisabled = true }
    func sceneWillResignActive(_ scene: UIScene) { UIApplication.shared.isIdleTimerDisabled = false }
}

final class GameViewController: UIViewController, WKNavigationDelegate {
    private var web: WKWebView!
    private let page = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web")

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    // Pulling back a shot near an edge must not leave the app on the first swipe.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        let paper = UIColor(red: 0xF8 / 255, green: 0xF4 / 255, blue: 0xE9 / 255, alpha: 1)
        view.backgroundColor = paper

        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsInlineMediaPlayback = true
        config.userContentController.addUserScript(WKUserScript(source: Self.fitScript, injectionTime: .atDocumentEnd, forMainFrameOnly: true))

        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = paper
        web.scrollView.backgroundColor = paper
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        #if DEBUG
        web.isInspectable = true
        #endif
        view.addSubview(web)
        load()
    }

    private func load() {
        guard let page else { return assertionFailure("Run ios/scripts/web.sh first") }
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    // iOS may drop the web process while the app is in the background; without this the player returns to a blank page.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }

    // Offline game: only the bundled page may load.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        action.request.url?.isFileURL == true || action.request.url?.scheme == "about" ? .allow : .cancel
    }

    // Draw the course edge to edge, but keep buttons and titles clear of the Dynamic Island and the rounded corners.
    // `translate` adds to the page's own `transform`, so the web layout itself stays as it is.
    private static let fitScript = """
    document.querySelector('meta[name=viewport]').content += ', viewport-fit=cover';
    const fit = document.createElement('style');
    fit.textContent = `
      @media (orientation: portrait) {
        header, h1, #logo, #hud, #scores { translate: 0 calc(env(safe-area-inset-top) * .8); }
      }
      @media (orientation: landscape) {
        main, #hud, #map { translate: env(safe-area-inset-left) 0; }
        header, #scores { translate: calc(env(safe-area-inset-right) * -1) 0; }
      }
      * { -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }`;
    document.head.append(fit);
    """
}
