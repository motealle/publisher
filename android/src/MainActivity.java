package ir.motealle.publisher;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.text.InputType;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String DEMO_ORIGIN = "https://appassets.androidplatform.net";
    private static final String DEMO = DEMO_ORIGIN + "/t/03/";
    private static final int PICK_FILE = 11;
    private static final int SAVE_FILE = 12;
    private WebView web;
    private String address = "";
    private ValueCallback<Uri[]> chooser;
    private byte[] pending;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        address = getPreferences(MODE_PRIVATE).getString("address", "");
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xff19231e);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
                view.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return insets;
            });
        }
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        TextView title = new TextView(this);
        title.setText("چاپ‌راه");
        title.setTextColor(0xffedf3ed);
        title.setTextSize(17);
        title.setPadding(12, 4, 22, 4);
        bar.addView(title,new LinearLayout.LayoutParams(0,-2,1));
        Button connect = new Button(this);
        connect.setText("فضای آنلاین");
        connect.setOnClickListener(v -> chooseAddress());
        bar.addView(connect);
        Button example = new Button(this);
        example.setText("نمونه");
        example.setOnClickListener(v -> web.loadUrl(DEMO));
        bar.addView(example);
        root.addView(bar);

        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(true);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!DEMO_ORIGIN.equals(origin(uri))) return null;
                String path = uri.getPath();
                if (path == null || path.contains("..")) return null;
                if (path.endsWith("/")) path += "index.html";
                String extension = path.substring(path.lastIndexOf('.') + 1);
                String mime = extension.equals("js") ? "text/javascript" : MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
                try {
                    InputStream stream = getAssets().open(path.substring(1));
                    return new WebResourceResponse(mime != null ? mime : "application/octet-stream","UTF-8",stream);
                } catch (IOException error) {
                    return new WebResourceResponse("text/plain","UTF-8",404,"Not found",java.util.Collections.emptyMap(),null);
                }
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri url = request.getUrl();
                if ("sms".equals(url.getScheme()) || "smsto".equals(url.getScheme())) {
                    composeMessage(url);
                    return true;
                }
                if ("https".equals(url.getScheme())) {
                    if (DEMO_ORIGIN.equals(origin(url)) || (!address.isEmpty() && origin(url).equals(origin(Uri.parse(address))))) return false;
                    openExternal(new Intent(Intent.ACTION_VIEW,url),"مرورگر پیدا نشد.");
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = callback;
                try { startActivityForResult(params.createIntent(),PICK_FILE); }
                catch (RuntimeException error) { chooser.onReceiveValue(null); chooser = null; }
                return true;
            }
        });
        web.setDownloadListener((url,userAgent,disposition,mime,length) -> {
            if (url.startsWith("blob:")) saveBlob(url);
            else saveRemote(url,userAgent,disposition,mime);
        });
        root.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(root);
        if (state == null || web.restoreState(state) == null) web.loadUrl(address.isEmpty() ? DEMO : address);
    }

    private static String origin(Uri uri) {
        if (uri == null || uri.getHost() == null) return "";
        return uri.getScheme() + "://" + uri.getHost().toLowerCase(Locale.ROOT) + (uri.getPort() < 0 || uri.getPort() == 443 ? "" : ":" + uri.getPort());
    }

    private void chooseAddress() {
        EditText field = new EditText(this);
        field.setSingleLine(true);
        field.setTextDirection(View.TEXT_DIRECTION_LTR);
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        field.setHint("https://example.ir/");
        field.setText(address);
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle("نشانی فضای نشر")
            .setMessage("نشانی HTTPS میز کار ناشر را وارد کنید. ورود با حساب چاپ‌راه انجام می‌شود.")
            .setView(field).setPositiveButton("باز کردن",null).setNegativeButton("انصراف",null).create();
        dialog.setOnShowListener(v -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
            try {
                URI parsed = new URI(field.getText().toString().trim()).normalize();
                if (!"https".equals(parsed.getScheme()) || parsed.getHost() == null || "appassets.androidplatform.net".equalsIgnoreCase(parsed.getHost()) ||
                    parsed.getRawUserInfo() != null || parsed.getRawQuery() != null || parsed.getRawFragment() != null) throw new IllegalArgumentException();
                String cleaned = parsed.toString().replaceAll("/+$","");
                address = cleaned.endsWith("/app") ? cleaned + "/" : cleaned + "/app/";
                getPreferences(MODE_PRIVATE).edit().putString("address",address).apply();
                web.loadUrl(address);
                dialog.dismiss();
            } catch (Exception error) { field.setError("نشانی HTTPS معتبر وارد کنید."); }
        }));
        dialog.show();
    }

    private void composeMessage(Uri uri) {
        String entire = uri.getEncodedSchemeSpecificPart();
        if (entire == null) return;
        String[] parts = entire.split("\\?",2);
        String phone = Uri.decode(parts[0]);
        if (!phone.matches("\\+?[0-9]{8,15}")) return;
        Intent intent = new Intent(Intent.ACTION_SENDTO,Uri.fromParts("smsto",phone,null));
        if (parts.length == 2 && parts[1].startsWith("body=")) intent.putExtra("sms_body",Uri.decode(parts[1].substring(5)));
        openExternal(intent,"برنامهٔ پیامک پیدا نشد.");
    }

    private void openExternal(Intent intent,String notice) {
        try { startActivity(intent); }
        catch (RuntimeException error) { Toast.makeText(this,notice,Toast.LENGTH_SHORT).show(); }
    }

    private void saveRemote(String url,String userAgent,String disposition,String mime) {
        Uri uri = Uri.parse(url);
        if (!"https".equals(uri.getScheme()) || !origin(uri).equals(origin(Uri.parse(web.getUrl())))) return;
        try {
            DownloadManager.Request request = new DownloadManager.Request(uri);
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) request.addRequestHeader("Cookie",cookies);
            request.addRequestHeader("User-Agent",userAgent);
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            String name = android.webkit.URLUtil.guessFileName(url,disposition,mime).replaceAll("[/\\\\]","-");
            request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,name);
            ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(request);
        } catch (RuntimeException error) { Toast.makeText(this,"دریافت فایل انجام نشد.",Toast.LENGTH_SHORT).show(); }
    }

    private void saveBlob(String url) {
        String pageOrigin = origin(Uri.parse(web.getUrl()));
        if (pageOrigin.isEmpty() || !url.startsWith("blob:" + pageOrigin + "/") || pending != null) return;
        WebMessagePort[] ports = web.createWebMessageChannel();
        ports[0].setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(WebMessagePort port,WebMessage message) {
                port.close();
                try {
                    String encoded = message.getData();
                    if (encoded == null || encoded.isEmpty() || encoded.length() > 7300000) throw new IllegalArgumentException();
                    pending = Base64.decode(encoded,Base64.DEFAULT);
                    String type = encoded.startsWith("77u/") ? "text/csv" : "application/octet-stream";
                    Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(type).putExtra(Intent.EXTRA_TITLE,type.equals("text/csv") ? "chaprah-report.csv" : "chaprah-attachment");
                    startActivityForResult(save,SAVE_FILE);
                } catch (RuntimeException error) {
                    pending = null;
                    Toast.makeText(MainActivity.this,"ذخیرهٔ فایل انجام نشد.",Toast.LENGTH_SHORT).show();
                }
            }
        });
        String script = "window.addEventListener('message',e=>{const p=e.ports[0];if(!p)return;"
            + "fetch(" + JSONObject.quote(url) + ").then(r=>r.blob()).then(b=>{if(b.size>5242880){p.postMessage('');return;}"
            + "const f=new FileReader();f.onload=()=>p.postMessage(String(f.result).split(',')[1]);f.readAsDataURL(b)}).catch(()=>p.postMessage(''));},{once:true})";
        web.evaluateJavascript(script,ignored -> web.postWebMessage(new WebMessage("chaprah-download",new WebMessagePort[]{ports[1]}),Uri.parse(pageOrigin)));
    }

    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        if (requestCode == PICK_FILE && chooser != null) {
            chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode,data));
            chooser = null;
        }
        if (requestCode == SAVE_FILE) {
            if (resultCode == RESULT_OK && data != null && pending != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    if (out != null) out.write(pending);
                } catch (IOException error) { Toast.makeText(this,"ذخیرهٔ فایل انجام نشد.",Toast.LENGTH_SHORT).show(); }
            }
            pending = null;
        }
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        web.saveState(state);
        super.onSaveInstanceState(state);
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
