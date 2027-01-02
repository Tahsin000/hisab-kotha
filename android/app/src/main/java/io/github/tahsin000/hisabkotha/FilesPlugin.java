package io.github.tahsin000.hisabkotha;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import org.json.JSONArray;

/** Uses Android's own "save as" and share screens, so the app needs no storage permission. */
@CapacitorPlugin(name = "Files")
public class FilesPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("mime"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        try {
            startActivityForResult(call, intent, "onPicked");
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    /** Opens the share screen with PNG pictures. They stay in the cache until the next share. */
    @PluginMethod
    public void share(PluginCall call) {
        try {
            JSONArray images = call.getArray("images");
            File folder = new File(getContext().getCacheDir(), "shared");
            File[] old = folder.listFiles();
            if (old != null) for (File file : old) file.delete();
            folder.mkdirs();

            ArrayList<Uri> uris = new ArrayList<>();
            for (int i = 0; i < images.length(); i++) {
                File file = new File(folder, "hisab-kotha-" + System.currentTimeMillis() + "-" + (i + 1) + ".png");
                try (OutputStream out = new FileOutputStream(file)) {
                    out.write(Base64.decode(images.getString(i), Base64.DEFAULT));
                }
                uris.add(FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".shared", file));
            }

            Intent intent = new Intent(uris.size() == 1 ? Intent.ACTION_SEND : Intent.ACTION_SEND_MULTIPLE).setType("image/png");
            if (uris.size() == 1) intent.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            else intent.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            ClipData clip = ClipData.newRawUri(null, uris.get(0));
            for (Uri uri : uris.subList(1, uris.size())) clip.addItem(new ClipData.Item(uri));
            intent.setClipData(clip);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(intent, null));
            call.resolve();
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @ActivityCallback
    private void onPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            call.resolve(new JSObject().put("saved", true));
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }
}
