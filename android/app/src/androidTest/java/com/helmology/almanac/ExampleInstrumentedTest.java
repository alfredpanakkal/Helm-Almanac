package com.helmology.almanac;

import static org.junit.Assert.*;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Smoke tests for the packaged Capacitor application on an Android runtime. */
@RunWith(AndroidJUnit4.class)
public class ExampleInstrumentedTest {

    @Test
    public void appUsesExpectedApplicationId() {
        Context appContext = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("com.helmology.almanac", appContext.getPackageName());
    }

    @Test
    public void launchesPackagedLocalWebApplication() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        Activity activity = InstrumentationRegistry.getInstrumentation().startActivitySync(
            new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        );
        assertNotNull("MainActivity did not launch", activity);

        try {
            WebView webView = findWebView(activity.getWindow().getDecorView());
            assertNotNull("Capacitor WebView was not created", webView);
            assertTrue(
                "Packaged web application did not mount in the WebView",
                waitForApplicationRoot(webView, 20000)
            );
        } finally {
            InstrumentationRegistry.getInstrumentation().runOnMainSync(activity::finish);
        }
    }

    private static WebView findWebView(View view) {
        if (view instanceof WebView) return (WebView) view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int index = 0; index < group.getChildCount(); index++) {
                WebView found = findWebView(group.getChildAt(index));
                if (found != null) return found;
            }
        }
        return null;
    }

    private static boolean waitForApplicationRoot(WebView webView, long timeoutMs) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + timeoutMs;
        while (SystemClock.elapsedRealtime() < deadline) {
            CountDownLatch response = new CountDownLatch(1);
            AtomicReference<String> result = new AtomicReference<>();
            InstrumentationRegistry.getInstrumentation().runOnMainSync(() ->
                webView.evaluateJavascript(
                    "Boolean(document.readyState === 'complete' && document.querySelector('#root') && document.querySelector('#root').children.length > 0)",
                    value -> {
                        result.set(value);
                        response.countDown();
                    }
                )
            );
            if (response.await(2, TimeUnit.SECONDS) && "true".equals(result.get())) return true;
            SystemClock.sleep(250);
        }
        return false;
    }
}
