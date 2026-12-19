using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Linq;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Msg = System.Collections.Generic.Dictionary<string,object>;

partial class Studio : Form {
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [STAThread] static void Main(string[] args) {
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch {}
        Application.EnableVisualStyles();
        System.Net.ServicePointManager.SecurityProtocol = System.Net.SecurityProtocolType.Tls12;
        bool single;
        using(var mutex=new System.Threading.Mutex(true, "Local\\MuseCanvasStudioV2"+(args.Contains("--smoke")?"Test":""), out single)) {
            if (!single) { MessageBox.Show("Muse Canvas 已经打开。"); return; }
            Application.Run(new Studio(args.Contains("--smoke")));
        }
    }
    static readonly string Base = AppDomain.CurrentDomain.BaseDirectory;
    const string Home="https://muse.ai/", Local="https://studio.musecanvas.local/index.html";
    readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength=32*1024*1024 };
    readonly WebView2 board = new WebView2 { Dock=DockStyle.Fill, DefaultBackgroundColor=Color.FromArgb(18,19,21) };
    WebView2 web;
    readonly string data,media;
    readonly bool smoke;
    bool closing=false;
    string profile="";
    Rectangle panel;
    static string S(Msg m,string k) {return m.ContainsKey(k) ? Convert.ToString(m[k]) : "";}
    static bool Muse(string url) {
        Uri u; return Uri.TryCreate(url,UriKind.Absolute,out u) && u.Scheme=="https" && u.IsDefaultPort && (u.Host=="muse.ai"||u.Host=="www.muse.ai");
    }
    Studio(bool test) {
        smoke=test;
        data=test ? Path.Combine(Base,"test-data") : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MuseCanvas","Studio");
        media=Path.Combine(data,"media"); Directory.CreateDirectory(media);
        Text="Muse Canvas FRAME v1.0"; Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        MinimumSize=new Size(940,630); Width=1500; Height=940; StartPosition=FormStartPosition.CenterScreen;
        if(!test) WindowState=FormWindowState.Maximized;
        BackColor=Color.FromArgb(18,19,21); Controls.Add(board);
        FormClosing+=async (sender,e)=>{
            if(closing || smoke || board.CoreWebView2==null || e.CloseReason!=CloseReason.UserClosing)return;
            e.Cancel=true; closing=true;
            try {
                await board.ExecuteScriptAsync("window.flushProject?.();void 0");
                await Task.Delay(170);
            }catch{}
            if(!IsDisposed)Close();
        };
        Shown+=async delegate {
            try {
                await board.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null,Path.Combine(data,"Workspace")));
                var c=board.CoreWebView2;
                c.Settings.AreHostObjectsAllowed=false; c.Settings.IsZoomControlEnabled=false;
                c.Settings.AreDefaultContextMenusEnabled=false;
                c.SetVirtualHostNameToFolderMapping("studio.musecanvas.local",Path.Combine(Base,"ui"),CoreWebView2HostResourceAccessKind.Deny);
                c.SetVirtualHostNameToFolderMapping("assets.musecanvas.local",media,CoreWebView2HostResourceAccessKind.Allow);
                c.NavigationStarting+=(s,e)=>{if(e.Uri!=Local)e.Cancel=true;};
                c.NewWindowRequested+=(s,e)=>e.Handled=true;
                c.WebMessageReceived+=Command;
                c.Navigate(Local);
                if(smoke) await SmokeTest();
            } catch(Exception ex) { if(smoke) File.WriteAllText(Path.Combine(data,"failure.txt"),ex.ToString()); else MessageBox.Show(ex.Message,"Muse Canvas 启动失败"); Close(); }
        };
    }
    void Post(object value) {
        if(!IsDisposed && board.CoreWebView2!=null && board.CoreWebView2.Source==Local) board.CoreWebView2.PostWebMessageAsJson(json.Serialize(value));
    }
    void State(string label) {Post(new {evt="status",label=label});}
    void Place() {
        if(web==null)return;
        web.Visible=panel.Width>0 && panel.Height>0;
        if(web.Visible) {web.Bounds=panel;if(showBrowser)web.BringToFront();else board.BringToFront();}
    }
    async Task Open(string id) {
        if(!Regex.IsMatch(id,@"^[a-z0-9-]{1,45}$"))throw new Exception("无效的账号标识");
        if(web!=null && profile==id && web.CoreWebView2!=null) {Place();return;}
        if(web!=null){web.Dispose();foreach(Form popup in OwnedForms)popup.Close();}
        profile=id;requests.Clear();showBrowser=false;reconnect=null;State("正在连接");
        var options=MuseOptions();PanelMessage("正在启动 Muse 网页",false);
        var w=new WebView2 {DefaultBackgroundColor=BackColor};
        web=w; Controls.Add(w); Place();
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(data,"Profiles",id),options);
        if(w!=web)return;
        await w.EnsureCoreWebView2Async(env);
        if(w!=web)return;
        var c=w.CoreWebView2; c.Settings.AreHostObjectsAllowed=false;
        c.Settings.IsPasswordAutosaveEnabled=false; c.Settings.IsGeneralAutofillEnabled=false;
        NetworkEvents(w);
        c.NewWindowRequested+=async (s,e)=>{
            e.Handled=true;
            if(!e.IsUserInitiated || !e.Uri.StartsWith("https://",StringComparison.OrdinalIgnoreCase))return;
            var def=e.GetDeferral();
            try {
                var pop=new Form{Width=680,Height=800,Text="Muse · 登录",StartPosition=FormStartPosition.CenterParent};
                var v=new WebView2{Dock=DockStyle.Fill};pop.Controls.Add(v);pop.Show(this);
                await v.EnsureCoreWebView2Async(env);
                v.CoreWebView2.Settings.AreHostObjectsAllowed=false;
                v.CoreWebView2.Settings.IsWebMessageEnabled=false;
                v.CoreWebView2.WindowCloseRequested+=delegate{pop.Close();};
                v.CoreWebView2.NavigationStarting+=(a,b)=>pop.Text=new Uri(b.Uri).Host;
                e.NewWindow=v.CoreWebView2;
            } catch {State("请在当前页登录");} finally {def.Complete();}
        };
        c.DownloadStarting+=(s,e)=>OnDownload(w,e);
        c.WebMessageReceived+=(s,e)=>{
            if(w!=web || !showBrowser || lastFailure!="" || !Muse(e.Source)||!Muse(c.Source))return;
            try { Receive(json.Deserialize<Msg>(e.WebMessageAsJson)); }
            catch(Exception ex){ Post(new {evt="notice",label=ex.Message}); }
        };
        if(!smoke)reconnect();
    }
    async Task SmokeTest() {
        for(int i=0;i<80;i++){await Task.Delay(200);if(await board.ExecuteScriptAsync("!!window.studioReady")=="true")break;}
        await Open("smoke");
        web.NavigateToString("<html><body><textarea></textarea></body></html>");
        await Task.Delay(900);
        var result=await board.ExecuteScriptAsync("JSON.stringify({ready:!!window.studioReady,nodes:document.querySelectorAll('.node').length,errors:window.startError})");
        File.WriteAllText(Path.Combine(data,"smoke.json"),result);
        using(var fs=File.Create(Path.Combine(data,"desktop.png")))await board.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs);
        Close();
    }
    async void Command(object sender, CoreWebView2WebMessageReceivedEventArgs e) {
        if(e.Source!=Local)return;
        string id="";
        try {
            var m=json.Deserialize<Msg>(e.WebMessageAsJson); id=S(m,"id");
            object result=true;
            switch(S(m,"op")){
            case "layout":
                double z=board.ClientSize.Width/Math.Max(1,Convert.ToDouble(m["vw"]));
                panel=new Rectangle((int)Math.Round(Convert.ToDouble(m["x"])*z),(int)Math.Round(Convert.ToDouble(m["y"])*z),(int)Math.Round(Convert.ToDouble(m["w"])*z),(int)Math.Round(Convert.ToDouble(m["h"])*z)); Place(); return;
            case "open":await Open(S(m,"profile"));break;
            case "home":if(reconnect!=null)reconnect();else await Open(profile);break;
            case "reload":if(!showBrowser||lastFailure!=""){if(reconnect!=null)reconnect();else await Open(profile);}else web.Reload();break;
            case "back":if(web!=null && web.CoreWebView2!=null && web.CanGoBack)web.GoBack();break;
            case "clear":if(web!=null){requests.Clear();await web.CoreWebView2.Profile.ClearBrowsingDataAsync();web.CoreWebView2.Navigate(Home);}break;
            case "fill":
                var owner=web;
                if(owner!=null&&S(m,"submit")=="True"){
                    for(int i=0;i<60;i++){
                        if(owner!=web||owner.IsDisposed||closing)throw new Exception("网页已切换，取消提交");
                        if(owner.CoreWebView2!=null&&Muse(owner.CoreWebView2.Source)&&
                           await owner.ExecuteScriptAsync("!!window.__mc?.fill")=="true")break;
                        await Task.Delay(200);
                    }
                    if(owner!=web||closing)throw new Exception("网页已切换，取消提交");
                }
                if(web==null || web.CoreWebView2==null || !Muse(web.CoreWebView2.Source))throw new Exception("请先在右侧打开 Muse 对话");
                result=await Fill(m);break;
            case "capture":await Take(S(m,"ticket"),S(m,"kind"));break;
            case "copyAsset":CopyAsset(S(m,"file"));break;
            case "purgeAsset":PurgeAsset(S(m,"file"));break;

            case "dates":
                var dates=new Dictionary<string,long>();
                foreach(string item in (System.Collections.IList)m["files"]){
                    try{var path=Asset(item);if(File.Exists(path))dates[item]=(long)(File.GetCreationTimeUtc(path)-new DateTime(1970,1,1)).TotalMilliseconds;}catch{}
                }
                result=dates;break;
            case "pick":result=Pick(S(m,"kind"));break;
            case "import":result=Chunk(m,false);break;
            case "export":Export(S(m,"file"));break;
            case "timeline":result=File.ReadAllText(Path.Combine(AnalysisDir(S(m,"dir")),"timeline.json"));break;
            case "still":result=await Grab(m);break;
            case "vision":result=await WritePrompt(S(m,"text"),S(m,"dir"),json.ConvertToType<int[]>(m["indices"]),S(m,"actor"));break;
            case "reverse":result=await Analyze(S(m,"file"));break;
            case "settings":result=Settings();break;
            case "configure":Configure(m);break;
            case "frameWrite":result=await WritePrompt(S(m,"text"),systemPrompt:S(m,"system"),pictures:json.ConvertToType<string[]>(m["pictures"]));break;
            case "github":
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://github.com/ZzZaadx/MuseCanvas-FRAME"){UseShellExecute=true});
                break;
            case "write":result=await WritePrompt(S(m,"text"),systemPrompt:S(m,"language")=="en"?"Polish the draft into one English image or video prompt. Preserve references, timing, camera moves, audio and exact quoted copy. Return the prompt only.":null);break;
            case "save":SaveState(S(m,"value"));break;
            case "load":result=LoadState();break;
            default:throw new Exception("未知操作");
            }
            Post(new {id=id,result=result});
        } catch(Exception ex){Post(new {id=id,error=ex.Message});}
    }
}

