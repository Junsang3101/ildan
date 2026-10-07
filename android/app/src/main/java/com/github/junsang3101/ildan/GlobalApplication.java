package com.github.junsang3101.ildan;

import android.app.Application;
import com.kakao.sdk.common.KakaoSdk;
import com.kakao.vectormap.KakaoMapSdk;

public class GlobalApplication extends Application {
    @Override
    public void onCreate() {
        super.onCreate();

        String kakaoNativeAppKey = "6f4a0dcc02781038dd715d735341adb0";
        KakaoSdk.init(this, kakaoNativeAppKey);
        KakaoMapSdk.init(this, kakaoNativeAppKey);
    }
}