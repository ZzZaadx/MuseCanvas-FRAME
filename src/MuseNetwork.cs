using System;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

partial class Studio {
    bool showBrowser=true;
    int launchVersion;
    string route="系统代理设置";
    string lastFailure="";
    // Honor Windows' enabled single local proxy. Leave PAC, manual exclusions,
    // remote proxies and custom per-protocol configurations to WebView2.
    CoreWebView2EnvironmentOptions MuseOptions() {
        route="系统网络设置";
        var options=new CoreWebView2EnvironmentOptions();
        try {
            using(var key=Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Internet Settings")){
                if(key==null||Convert.ToInt32(key.GetValue("ProxyEnable",0))!=1||
                  !String.IsNullOrEmpty(Convert.ToString(key.GetValue("AutoConfigURL"))))return options;
                var proxy=Convert.ToString(key.GetValue("ProxyServer")).Trim();
                var match=Regex.Match(proxy,@"^(?:http://)?(?:127\.0\.0\.1|localhost):([0-9]{1,5})/?$",RegexOptions.IgnoreCase);
                if(!match.Success)return options;
                int port=Int32.Parse(match.Groups[1].Value);
                if(port<1||port>65535)return options;
                string exclude=Convert.ToString(key.GetValue("ProxyOverride")).Trim();
                if(!Regex.IsMatch(exclude,@"\A[a-zA-Z0-9\-\.\*_:;/<>\[\],]*\z")||exclude.Contains("<-loopback>"))return options;
                options.AdditionalBrowserArguments="--disable-quic --proxy-server=http://127.0.0.1:"+port+
                   (exclude.Length>0?" --proxy-bypass-list="+exclude:"");
                route="本机代理 127.0.0.1:"+port;
            }
        } catch {route="系统网络设置";return new CoreWebView2EnvironmentOptions();}
        return options;
    }
    void PanelMessage(string message,bool error) {
        Post(new {evt="network",route=route,label=message,failed=error});
    }
    void NetworkEvents(WebView2 view) {
        var core=view.CoreWebView2;
        int attempts=0;
        bool landing=false,startedByHost=false;
        ulong current=0;
        string host="muse.ai";
        DateTime began=DateTime.UtcNow;
        Action home=()=>{
            if(view!=web||view.IsDisposed)return;
            startedByHost=true;
            core.Navigate(Home);
        };
        reconnect=()=>{attempts=0;home();};
        core.NavigationStarting+=(sender,e)=>{
            Uri uri;
            if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out uri)||uri.Scheme!="https"){e.Cancel=true;return;}
            if(view!=web)return;
            host=uri.Host;
            if(!e.IsRedirected){
                current=e.NavigationId;
                landing=startedByHost && e.Uri==Home;
                startedByHost=false;
                began=DateTime.UtcNow;
                lastFailure="";
                ++launchVersion;
                if(landing){
                    showBrowser=false;Place();
                    PanelMessage("正在连接 "+host,false);
                    Progress(view,launchVersion,began,()=>host);
                } else {showBrowser=true;Place();}
            }
            if(landing)PanelMessage("正在连接 "+host,false);
            State(Muse(e.Uri)?"正在加载":host);
        };
        core.DOMContentLoaded+=async (sender,e)=>{
            if(view!=web||view.IsDisposed||current!=e.NavigationId)return;
            showBrowser=true;Place();++launchVersion;
            if(Muse(core.Source))await BindMuse(view);
        };
        core.NavigationCompleted+=async (sender,e)=>{
            if(view!=web||view.IsDisposed||current!=e.NavigationId)return;
            int version=++launchVersion;
            var status=e.WebErrorStatus;
            int http=e.HttpStatusCode;
            bool retryable=Regex.IsMatch(status.ToString(),@"^(ServerUnreachable|Timeout|ConnectionAborted|ConnectionReset|Disconnected|CannotConnect|HostNameNotResolved|UnexpectedError|ConnectionRefused|ConnectionClosed|ProxyConnectionFailed|Unknown)$");
            bool gateway=http==502||http==503||http==504;
            if(!e.IsSuccess||gateway){
                if(status==CoreWebView2WebErrorStatus.OperationCanceled){showBrowser=true;Place();return;}
                if(!landing || (!retryable&&!gateway)){
                    showBrowser=true;Place();State(host+" · "+status);return;
                }
                lastFailure=gateway?"HTTP "+http:status.ToString();
                showBrowser=false;Place();
                if(attempts<2){
                    attempts++;State("正在重试 "+attempts+"/2");
                    PanelMessage(host+" 连接中断，准备第 "+attempts+" 次重试",false);
                    await Task.Delay(1500*attempts);
                    if(view==web&&!view.IsDisposed&&version==launchVersion)home();
                    return;
                }
                State("未连接");
                PanelMessage(host+" · "+lastFailure,true);return;
            }
            landing=false;attempts=0;showBrowser=true;Place();
            if(!Muse(core.Source)){State(new Uri(core.Source).Host);return;}
            await BindMuse(view);
        };
    }
    Action reconnect;
    async void Progress(WebView2 view,int version,DateTime start,Func<string> currentHost){
        for(int i=0;i<180;i++){
            await Task.Delay(1000);
            if(IsDisposed||view!=web||view.IsDisposed||version!=launchVersion||showBrowser)return;
            int elapsed=(int)(DateTime.UtcNow-start).TotalSeconds;
            PanelMessage("正在连接 "+currentHost()+" · "+elapsed+" 秒",false);
        }
    }
    async Task BindMuse(WebView2 view){
        try {
            if(view!=web||view.IsDisposed||!Muse(view.CoreWebView2.Source))return;
            var c=view.CoreWebView2;
            string script=File.ReadAllText(Path.Combine(Base,"src","muse.js"));
            await c.ExecuteScriptAsync(script);
            await Restore(view);
        } catch {if(view==web&&!view.IsDisposed)State("页面变化 · 请刷新");}
    }
}
