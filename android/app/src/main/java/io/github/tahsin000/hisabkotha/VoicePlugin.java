package io.github.tahsin000.hisabkotha;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.annotation.RequiresApi;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/**
 * Turns speech into text with the recogniser already on the phone.
 * It uses the offline language when that is installed and the phone's normal service otherwise.
 */
@CapacitorPlugin(name = "Voice", permissions = @Permission(alias = "microphone", strings = Manifest.permission.RECORD_AUDIO))
public class VoicePlugin extends Plugin {

    private SpeechRecognizer recognizer;

    /** Goes up with every session, so a late event from an old one is ignored. */
    private int session = 0;

    /** Answers with offline: "installed", "downloadable" or "unknown". */
    @PluginMethod
    public void check(PluginCall call) {
        String language = call.getString("language", "bn-BD");
        boolean available = SpeechRecognizer.isRecognitionAvailable(getContext());
        findOffline(language, (offline) ->
            call.resolve(new JSObject().put("available", available || "installed".equals(offline.state)).put("offline", offline.state))
        );
    }

    @PluginMethod
    public void download(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.reject("unsupported");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                SpeechRecognizer helper = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
                helper.triggerModelDownload(intent(call.getString("language", "bn-BD")));
                // Destroying it at once can cancel the request on some phones.
                getBridge().getWebView().postDelayed(helper::destroy, 5000);
                call.resolve();
            } catch (Exception error) {
                call.reject(error.getMessage(), error);
            }
        });
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call);
        else requestPermissionForAlias("microphone", call, "afterPermission");
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call);
        else call.reject("denied", "denied");
    }

    private void begin(PluginCall call) {
        String language = call.getString("language", "bn-BD");
        findOffline(language, (offline) -> {
            boolean onDevice = "installed".equals(offline.state);
            if (!onDevice && !SpeechRecognizer.isRecognitionAvailable(getContext())) {
                call.reject("missing", "missing");
                return;
            }
            try {
                listen(onDevice ? offline.language : language, onDevice);
                call.resolve();
            } catch (Exception error) {
                call.reject(error.getMessage(), "failed", error);
            }
        });
    }

    /** Must run on the main thread. */
    private void listen(String language, boolean onDevice) {
        close();
        int mine = ++session;
        recognizer = onDevice && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
            ? SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext())
            : SpeechRecognizer.createSpeechRecognizer(getContext());
        recognizer.setRecognitionListener(new Listener(mine));
        recognizer.startListening(intent(language));
    }

    /** Asks for the final text. The session ends when that arrives. */
    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (recognizer != null) recognizer.stopListening();
            call.resolve();
        });
    }

    /** Ends the session and drops anything not yet heard. */
    @PluginMethod
    public void cancel(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            close();
            call.resolve();
        });
    }

    private Intent intent(String language) {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
            .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName())
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L);
    }

    private void close() {
        session++;
        if (recognizer == null) return;
        recognizer.cancel();
        recognizer.destroy();
        recognizer = null;
    }

    private record Offline(String state, String language) {}

    /** Always answers once, on the main thread, even when the phone never replies. */
    private void findOffline(String language, Consumer<Offline> done) {
        getActivity().runOnUiThread(() -> {
            Offline unknown = new Offline("unknown", language);
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || !SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
                done.accept(unknown);
                return;
            }
            askOffline(language, unknown, done);
        });
    }

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private void askOffline(String language, Offline unknown, Consumer<Offline> done) {
        SpeechRecognizer helper;
        try {
            helper = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
        } catch (Exception error) {
            done.accept(unknown);
            return;
        }
        boolean[] answered = { false };
        Consumer<Offline> once = (answer) -> {
            if (answered[0]) return;
            answered[0] = true;
            helper.destroy();
            done.accept(answer);
        };
        getBridge().getWebView().postDelayed(() -> once.accept(unknown), 1500);
        helper.checkRecognitionSupport(
            intent(language),
            getContext().getMainExecutor(),
            new RecognitionSupportCallback() {
                @Override
                public void onSupportResult(RecognitionSupport support) {
                    String installed = match(support.getInstalledOnDeviceLanguages(), language);
                    if (installed != null) once.accept(new Offline("installed", installed));
                    else if (match(support.getSupportedOnDeviceLanguages(), language) != null) once.accept(new Offline("downloadable", language));
                    else once.accept(unknown);
                }

                @Override
                public void onError(int error) {
                    once.accept(unknown);
                }
            }
        );
    }

    /** Prefers the exact tag, then the same language from another country, such as bn-IN for bn-BD. */
    private static String match(List<String> tags, String wanted) {
        String base = wanted.split("-")[0];
        String close = null;
        for (String tag : tags) {
            if (tag.equalsIgnoreCase(wanted)) return tag;
            if (tag.split("[-_]")[0].equalsIgnoreCase(base)) close = tag;
        }
        return close;
    }

    private static String problem(int error) {
        return switch (error) {
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "denied";
            case SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER -> "network";
            case SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "silent";
            case 12, 13 -> "language"; // ERROR_LANGUAGE_NOT_SUPPORTED, ERROR_LANGUAGE_UNAVAILABLE
            default -> "failed";
        };
    }

    private class Listener implements RecognitionListener {

        private final int mine;

        Listener(int mine) {
            this.mine = mine;
        }

        private void send(Bundle results) {
            ArrayList<String> texts = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (mine == session && texts != null && !texts.isEmpty() && !texts.get(0).isBlank()) {
                notifyListeners("text", new JSObject().put("text", texts.get(0)));
            }
        }

        private void end(String problem) {
            if (mine != session) return;
            close();
            notifyListeners("end", new JSObject().put("problem", problem));
        }

        @Override
        public void onPartialResults(Bundle results) {
            send(results);
        }

        @Override
        public void onResults(Bundle results) {
            send(results);
            end("");
        }

        @Override
        public void onError(int error) {
            end(problem(error));
        }

        @Override
        public void onReadyForSpeech(Bundle params) {}

        @Override
        public void onBeginningOfSpeech() {}

        @Override
        public void onRmsChanged(float level) {}

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onEvent(int type, Bundle params) {}
    }

    @Override
    protected void handleOnPause() {
        // The microphone must not stay on when the app is in the background. The permission dialog
        // also pauses the app, but nothing is listening yet at that point.
        if (recognizer == null) return;
        close();
        notifyListeners("end", new JSObject().put("problem", ""));
    }
}
