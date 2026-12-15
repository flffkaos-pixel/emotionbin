package com.emotionbin.app;

import java.util.ArrayList;
import java.util.List;

import org.json.JSONArray;
import org.json.JSONObject;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.activity.EdgeToEdge;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;

public class MainActivity extends AppCompatActivity {
    private WebView webView;
    private AdView adView;              // 하단 배너 (레이아웃 안에 자리 확보)
    private InterstitialAd interstitialAd;
    private boolean interstitialShownThisSession = false;

    private static final String BANNER_ID = "ca-app-pub-1955893232253258/6745392770";
    private static final String INTERSTITIAL_ID = "ca-app-pub-1955893232253258/4261815186";
    private static final String PACKAGE_NAME = "com.emotionbin.app";
    // 인라인 배너(글 5개마다) 광고 유닛
    private static final String INLINE_AD_UNIT_ID = "ca-app-pub-1955893232253258/4430727142";
    private static final int AD_SLOT_INTERVAL = 5; // JS와 일치

    private FrameLayout adOverlay;
    private final List<AdView> inlineAds = new ArrayList<>();
    private String lastAdContainerId = null;
    private String adContainerBeforeModal = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        setContentView(R.layout.activity_main);

        // 시스템 바(상태·내비) 인셋 처리 — Android 15+ 넓은 화면에서 콘텐츠가 바에 가리지 않게
        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.root), (v, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            v.setPadding(0, bars.top, 0, bars.bottom);
            return windowInsets;
        });

        webView = findViewById(R.id.webview);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");
        webView.setWebViewClient(new WebViewClient());
        try {
            webView.loadUrl("https://emotionbin.pages.dev");
        } catch (Throwable t) {
            // WebView 초기화 실패해도 앱은 죽지 않게
        }

        // 광고 뷰는 먼저 찾아두고(메인 스레드), 초기화·로드는 백그라운드로 미룸
        adView = findViewById(R.id.adview);
        adOverlay = findViewById(R.id.ad_overlay);
        if (adOverlay != null) { adOverlay.setClickable(false); adOverlay.setFocusable(false); }

        // 웹 스크롤 시 인라인 광고 슬롯 위치 재계산
        try {
            webView.setOnScrollChangeListener((v, scrollX, scrollY, oldX, oldY) -> {
                if (lastAdContainerId != null) repositionInlineAds(lastAdContainerId);
            });
        } catch (Throwable t) { }

        // ponytail: MobileAds.initialize는 무거운 작업 — 구형 기기(Android 7)에서
        // 메인 스레드를 막아 ANR/크래시를 유발하므로 별도 스레드에서 초기화한다.
        new Thread(() -> {
            try {
                MobileAds.initialize(MainActivity.this);
            } catch (Throwable t) {
                return; // 광고 실패는 치명 아님
            }
            runOnUiThread(() -> {
                try {
                    if (adView != null) adView.loadAd(new AdRequest.Builder().build());
                    loadInterstitial();
                } catch (Throwable t) {
                    // 광고 로드 실패는 앱 동작에 영향 없음
                }
            });
        }, "ads-init").start();
    }

    private void loadInterstitial() {
        InterstitialAd.load(this, INTERSTITIAL_ID,
                new AdRequest.Builder().build(),
                new InterstitialAdLoadCallback() {
                    @Override
                    public void onAdLoaded(InterstitialAd ad) {
                        interstitialAd = ad;
                    }

                    @Override
                    public void onAdFailedToLoad(LoadAdError error) {
                        interstitialAd = null;
                    }
                });
    }

    class AndroidBridge {
        @JavascriptInterface
        public void showInterstitial() {
            runOnUiThread(() -> {
                // ponytail: 세션당 1회 제한 — 삭제/태우기 때마다 광고면 피로도·리뷰 지름
                if (interstitialShownThisSession) return;
                if (interstitialAd != null) {
                    interstitialShownThisSession = true;
                    interstitialAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                        @Override
                        public void onAdDismissedFullScreenContent() {
                            interstitialAd = null;
                            loadInterstitial();
                        }

                        @Override
                        public void onAdFailedToShowFullScreenContent(AdError adError) {
                            loadInterstitial();
                        }
                    });
                    interstitialAd.show(MainActivity.this);
                } else {
                    loadInterstitial();
                }
            });
        }

        // 글쓰기 모달: 화면을 덮는 300x250 광고는 쓰지 않고,
        // 폼 안에 확보한 #dump-modal-ad-slot 에 배너를 맞춘다.
        // 하단 배너도 그대로 유지되므로 기본 배너 + 모달 배너가 공존한다.
        @JavascriptInterface
        public void showModalAd() {
            runOnUiThread(() -> {
                try {
                    if (!"dump-modal".equals(lastAdContainerId)) adContainerBeforeModal = lastAdContainerId;
                    if (adOverlay != null) adOverlay.setVisibility(View.VISIBLE);
                    if (adView != null) adView.setVisibility(View.VISIBLE);
                } catch (Throwable t) { }
            });
        }

        @JavascriptInterface
        public void hideModalAd() {
            runOnUiThread(() -> {
                try {
                    if (adView != null) adView.setVisibility(View.VISIBLE);
                    clearInlineAds();
                    if (adOverlay != null && adContainerBeforeModal != null) {
                        adOverlay.setVisibility(View.VISIBLE);
                        repositionInlineAds(adContainerBeforeModal);
                    } else if (adOverlay != null) {
                        lastAdContainerId = null;
                        adOverlay.setVisibility(View.GONE);
                    }
                    adContainerBeforeModal = null;
                } catch (Throwable t) { }
            });
        }

        // 피드 광고는 웹이 확보한 .ad-slot 안의 인라인 배너만 사용한다.
        // 예전 피드 하단 네이티브 카드는 콘텐츠를 덮으므로 더 이상 띄우지 않는다.
        @JavascriptInterface
        public void showFeedAd() {
            runOnUiThread(() -> {
                if (adOverlay != null) adOverlay.setVisibility(View.VISIBLE);
                if (lastAdContainerId != null) repositionInlineAds(lastAdContainerId);
            });
        }

        @JavascriptInterface
        public void hideFeedAd() {
            runOnUiThread(() -> {
                lastAdContainerId = null;
                clearInlineAds();
                if (adOverlay != null) adOverlay.setVisibility(View.GONE);
            });
        }

        // Google Play 리뷰 요청 — 검색 노출 신호(평점/리뷰) 확보용
        @JavascriptInterface
        public void openPlayReview() {
            runOnUiThread(() -> {
                // market:// 가 없으면(에뮬레이터 등) 웹 URL로 폴백
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW,
                            Uri.parse("market://details?id=" + PACKAGE_NAME));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    MainActivity.this.startActivity(intent);
                    return;
                } catch (Throwable t) { /* 폴백 */ }
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW,
                            Uri.parse("https://play.google.com/store/apps/details?id=" + PACKAGE_NAME));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    MainActivity.this.startActivity(intent);
                } catch (Throwable t) { /* 못 열면 무시 */ }
            });
        }

        // ===== 인라인 광고 슬롯 (공개 피드 / TOP10, 글 5개마다) =====
        // 웹이 container.innerHTML 로 <div class="ad-slot"> 를 넣은 뒤 호출한다.
        // 웹 페이지 안에는 AdMob 네이티브 뷰를 넣을 수 없으므로,
        // 네이티브 AdView 를 전체화면 오버레이에 배치해 슬롯 좌표에 맞춘다.
        @JavascriptInterface
        public void syncAdSlots(String containerId) {
            runOnUiThread(() -> repositionInlineAds(containerId));
        }
    }

    private void repositionInlineAds(String containerId) {
        if (adOverlay == null || webView == null || containerId == null || containerId.isEmpty()) return;
        lastAdContainerId = containerId;

        // 컨테이너 안의 .ad-slot 좌표를 device px 로 돌려주는 JS
        String js = "(function(){"
                + "var c=document.getElementById('" + containerId + "');"
                + "if(!c) return [];"
                + "var dpr=window.devicePixelRatio||1;"
                + "var els=c.querySelectorAll('.ad-slot');"
                + "var out=[];"
                + "for(var i=0;i<els.length;i++){"
                +   "var r=els[i].getBoundingClientRect();"
                +   "out.push({x:r.left*dpr,y:r.top*dpr,w:r.width*dpr,h:r.height*dpr});"
                + "}"
                + "return out;})()";

        try {
            webView.evaluateJavascript(js, value -> {
                try {
                    String json = value;
                    if (json == null) return;
                    // 콜백은 UI 스레드에서 오지만 안전하게 한 번 더
                    runOnUiThread(() -> applySlots(json));
                } catch (Throwable t) { }
            });
        } catch (Throwable t) { }
    }

    private void applySlots(String json) {
        if (adOverlay == null || webView == null) return;
        try {
            JSONArray arr = new JSONArray(json == null ? "[]" : json);
            int[] wvLoc = new int[2];
            int[] ovLoc = new int[2];
            webView.getLocationOnScreen(wvLoc);
            adOverlay.getLocationOnScreen(ovLoc);

            int padL = webView.getPaddingLeft();
            int padT = webView.getPaddingTop();
            int wvTop = wvLoc[1] + padT;
            int wvLeft = wvLoc[0] + padL;
            int wvHeight = webView.getHeight();
            int wvWidth = webView.getWidth();

            // {left, top, width} — 화면에 실제로 보이는 슬롯만 모은다.
            List<int[]> visibleSlots = new ArrayList<>();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                double x = o.optDouble("x", 0);
                double y = o.optDouble("y", 0);
                double w = o.optDouble("w", wvWidth);
                double h = o.optDouble("h", 48);

                int slotScreenTop = wvTop + (int) Math.round(y);
                int slotScreenBottom = slotScreenTop + Math.max(1, (int) Math.round(h));
                if (slotScreenBottom < wvTop || slotScreenTop > wvTop + wvHeight) continue;

                int left = wvLeft + (int) Math.round(x) - ovLoc[0];
                int top = wvTop + (int) Math.round(y) - ovLoc[1];
                int width = Math.max(1, (int) Math.round(w));
                visibleSlots.add(new int[]{left, top, width});
            }

            // 스크롤할 때마다 광고를 지우고 다시 로드하면 깜빡이고 요청도 낭비된다.
            // 슬롯 수가 같으면 기존 AdView의 좌표만 갱신한다.
            if (inlineAds.size() == visibleSlots.size()) {
                for (int i = 0; i < visibleSlots.size(); i++) {
                    int[] slot = visibleSlots.get(i);
                    AdView ad = inlineAds.get(i);
                    FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) ad.getLayoutParams();
                    lp.width = slot[2];
                    ad.setLayoutParams(lp);
                    ad.setTranslationX(slot[0]);
                    ad.setTranslationY(slot[1]);
                }
                return;
            }

            clearInlineAds();
            for (int[] slot : visibleSlots) {
                AdView ad = new AdView(this);
                ad.setAdSize(AdSize.BANNER);
                ad.setAdUnitId(INLINE_AD_UNIT_ID);
                FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.WRAP_CONTENT);
                lp.width = slot[2];
                ad.setLayoutParams(lp);
                ad.setTranslationX(slot[0]);
                ad.setTranslationY(slot[1]);
                try { ad.loadAd(new AdRequest.Builder().build()); } catch (Throwable t) { }
                adOverlay.addView(ad);
                inlineAds.add(ad);
            }
        } catch (Throwable t) { /* 광고 실패는 앱 동작에 영향 없음 */ }
    }

    private void clearInlineAds() {
        try {
            for (AdView a : inlineAds) { try { adOverlay.removeView(a); } catch (Throwable t) { } try { a.destroy(); } catch (Throwable t) { } }
        } catch (Throwable t) { }
        inlineAds.clear();
        try { if (adOverlay != null) adOverlay.removeAllViews(); } catch (Throwable t) { }
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        clearInlineAds();
        super.onDestroy();
    }
}