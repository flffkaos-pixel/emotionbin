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
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.EdgeToEdge;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.nativead.NativeAd;
import com.google.android.gms.ads.nativead.NativeAdView;

public class MainActivity extends AppCompatActivity {
    private WebView webView;
    private AdView adView;              // 하단 배너
    private AdView adViewModal;          // 글쓰기 모달용 300x250
    private LinearLayout feedAdContainer; // 피드 네이티브 카드
    private InterstitialAd interstitialAd;
    private NativeAd nativeAd;
    private boolean interstitialShownThisSession = false;

    private static final String BANNER_ID = "ca-app-pub-1955893232253258/6745392770";
    private static final String INTERSTITIAL_ID = "ca-app-pub-1955893232253258/4261815186";
    private static final String NATIVE_ID = "ca-app-pub-1955893232253258/2582616018";
    private static final String PACKAGE_NAME = "com.emotionbin.app";
    // 인라인 배너(글 5개마다) 광고 유닛
    private static final String INLINE_AD_UNIT_ID = "ca-app-pub-1955893232253258/4430727142";
    private static final int AD_SLOT_INTERVAL = 5; // JS와 일치

    private FrameLayout adOverlay;
    private final List<AdView> inlineAds = new ArrayList<>();
    private String lastAdContainerId = null;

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
        adViewModal = findViewById(R.id.adview_modal);
        feedAdContainer = findViewById(R.id.feed_ad_container);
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
                    if (adViewModal != null) {
                        adViewModal.setAdListener(new AdListener() {
                            @Override
                            public void onAdFailedToLoad(LoadAdError error) {
                                adViewModal.setVisibility(View.GONE);
                            }
                        });
                    }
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

    // ===== 피드 네이티브 광고 =====
    private void loadNativeAd() {
        com.google.android.gms.ads.AdLoader loader = new com.google.android.gms.ads.AdLoader.Builder(this, NATIVE_ID)
                .forNativeAd(ad -> {
                    if (isFinishing()) { ad.destroy(); return; }
                    if (nativeAd != null) nativeAd.destroy();
                    nativeAd = ad;
                    populateNativeAd(ad);
                    feedAdContainer.setVisibility(View.VISIBLE);
                })
                .withAdListener(new AdListener() {
                    @Override
                    public void onAdFailedToLoad(LoadAdError error) {
                        feedAdContainer.setVisibility(View.GONE);
                    }
                })
                .build();
        loader.loadAd(new AdRequest.Builder().build());
    }

    private void populateNativeAd(NativeAd ad) {
        NativeAdView adViewNative = (NativeAdView) getLayoutInflater().inflate(R.layout.ad_native_card, feedAdContainer, false);

        TextView headline = adViewNative.findViewById(R.id.ad_headline);
        TextView body = adViewNative.findViewById(R.id.ad_body);
        TextView advertiser = adViewNative.findViewById(R.id.ad_advertiser);
        Button cta = adViewNative.findViewById(R.id.ad_cta);
        com.google.android.gms.ads.nativead.MediaView media = adViewNative.findViewById(R.id.ad_media);

        adViewNative.setHeadlineView(headline);
        adViewNative.setBodyView(body);
        adViewNative.setAdvertiserView(advertiser);
        adViewNative.setCallToActionView(cta);
        adViewNative.setMediaView(media);

        headline.setText(ad.getHeadline() != null ? ad.getHeadline() : "");
        if (ad.getBody() == null) body.setVisibility(View.GONE);
        else { body.setText(ad.getBody()); body.setVisibility(View.VISIBLE); }
        if (ad.getAdvertiser() == null) advertiser.setVisibility(View.GONE);
        else { advertiser.setText(ad.getAdvertiser()); advertiser.setVisibility(View.VISIBLE); }
        if (ad.getCallToAction() == null) cta.setText("자세히 보기");
        else cta.setText(ad.getCallToAction());

        adViewNative.setNativeAd(ad);
        feedAdContainer.removeAllViews();
        feedAdContainer.addView(adViewNative);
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

        // 글쓰기 모달: 하단 배너 숨기고 300x250 사각 광고 표시
        @JavascriptInterface
        public void showModalAd() {
            runOnUiThread(() -> {
                if (adView == null || adViewModal == null) return;
                try {
                    adView.setVisibility(View.GONE);
                    adViewModal.setVisibility(View.VISIBLE);
                    adViewModal.loadAd(new AdRequest.Builder().build());
                } catch (Throwable t) { }
            });
        }

        @JavascriptInterface
        public void hideModalAd() {
            runOnUiThread(() -> {
                if (adView == null || adViewModal == null) return;
                adViewModal.setVisibility(View.GONE);
                adView.setVisibility(View.VISIBLE);
            });
        }

        // 피드 탐색 중 네이티브 카드 표시/숨김
        @JavascriptInterface
        public void showFeedAd() {
            runOnUiThread(() -> {
                if (feedAdContainer == null) return;
                try { loadNativeAd(); } catch (Throwable t) { }
            });
        }

        @JavascriptInterface
        public void hideFeedAd() {
            runOnUiThread(() -> {
                if (feedAdContainer == null) return;
                try {
                    feedAdContainer.setVisibility(View.GONE);
                    if (nativeAd != null) { nativeAd.destroy(); nativeAd = null; }
                } catch (Throwable t) { }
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

            clearInlineAds();

            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                double x = o.optDouble("x", 0);
                double y = o.optDouble("y", 0);
                double w = o.optDouble("w", wvWidth);
                double h = o.optDouble("h", 48);

                // rect 는 viewport 기준(CSS px*dpr)이므로 webView 화면좌표와 결합
                int left = wvLeft + (int) Math.round(x) - ovLoc[0];
                int top = wvTop + (int) Math.round(y) - ovLoc[1];
                int width = Math.max(1, (int) Math.round(w));

                // 화면 밖으로 벗어난 슬롯은 건너뜀 (겹침 방지)
                int slotScreenTop = wvTop + (int) Math.round(y);
                int slotScreenBottom = slotScreenTop + Math.max(1, (int) Math.round(h));
                if (slotScreenBottom < wvTop || slotScreenTop > wvTop + wvHeight) continue;

                AdView ad = new AdView(this);
                ad.setAdSize(AdSize.BANNER);
                ad.setAdUnitId(INLINE_AD_UNIT_ID);
                FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.WRAP_CONTENT);
                // 배너 폭을 슬롯 폭으로 맞춤
                lp.width = width;
                ad.setLayoutParams(lp);
                ad.setTranslationX(left);
                ad.setTranslationY(top);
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
        if (nativeAd != null) nativeAd.destroy();
        super.onDestroy();
    }
}