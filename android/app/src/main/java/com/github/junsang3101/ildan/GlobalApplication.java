package com.github.junsang3101.ildan;

import android.app.Application;
import com.kakao.sdk.common.KakaoSdk;

public class GlobalApplication extends Application {
    @Override
    public void onCreate() {
        super.onCreate();

        // ⚠️ "YOUR_NATIVE_APP_KEY" 부분을 카카오 디벨로퍼스에서 받은 실제 네이티브 앱 키로 변경하세요!
        KakaoSdk.init(this, "D0ZMUO6vn7kHMP0q+7eSIelppNU=");
    }
}