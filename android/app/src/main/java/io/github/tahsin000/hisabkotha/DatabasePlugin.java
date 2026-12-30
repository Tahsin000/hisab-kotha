package io.github.tahsin000.hisabkotha;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

/** Runs SQL on the SQLite that ships with Android. The schema and its versions live in src/data/schema.ts. */
@CapacitorPlugin(name = "Database")
public class DatabasePlugin extends Plugin {

    private SQLiteDatabase database;

    private synchronized SQLiteDatabase open() {
        if (database == null || !database.isOpen()) {
            database = getContext().openOrCreateDatabase("hisab.db", Context.MODE_PRIVATE, null);
            database.setForeignKeyConstraintsEnabled(true);
        }
        return database;
    }

    @PluginMethod
    public void query(PluginCall call) {
        try (Cursor cursor = open().rawQuery(call.getString("sql"), null)) {
            JSArray rows = new JSArray();
            String[] names = cursor.getColumnNames();
            while (cursor.moveToNext()) {
                JSObject row = new JSObject();
                for (int i = 0; i < names.length; i++) {
                    switch (cursor.getType(i)) {
                        case Cursor.FIELD_TYPE_NULL -> row.put(names[i], JSONObject.NULL);
                        case Cursor.FIELD_TYPE_INTEGER -> row.put(names[i], cursor.getLong(i));
                        case Cursor.FIELD_TYPE_FLOAT -> row.put(names[i], cursor.getDouble(i));
                        default -> row.put(names[i], cursor.getString(i));
                    }
                }
                rows.put(row);
            }
            call.resolve(new JSObject().put("rows", rows));
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @PluginMethod
    public void run(PluginCall call) {
        try {
            JSONArray statements = call.getArray("statements");
            SQLiteDatabase db = open();
            db.beginTransaction();
            try {
                for (int i = 0; i < statements.length(); i++) {
                    JSONObject statement = statements.getJSONObject(i);
                    JSONArray given = statement.optJSONArray("args");
                    Object[] args = new Object[given == null ? 0 : given.length()];
                    for (int j = 0; j < args.length; j++) args[j] = given.isNull(j) ? null : given.get(j);
                    db.execSQL(statement.getString("sql"), args);
                }
                db.setTransactionSuccessful();
            } finally {
                db.endTransaction();
            }
            call.resolve();
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (database != null) database.close();
    }
}
