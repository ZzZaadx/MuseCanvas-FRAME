using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Msg=System.Collections.Generic.Dictionary<string,object>;

partial class Studio {
    class CaptureRequest {
        public string Id,Prompt,Expected,Kind;
        public bool Armed;
        public object Baseline;
        public DateTime Expires=DateTime.UtcNow.AddMinutes(30);
    }
    readonly Dictionary<string,CaptureRequest> requests=new Dictionary<string,CaptureRequest>();
    CaptureRequest Request(string id,string text){
        foreach(var key in requests.Where(k=>k.Value.Expires<DateTime.UtcNow).Select(k=>k.Key).ToArray())requests.Remove(key);
        if(!Regex.IsMatch(id,@"\A[a-f0-9-]{36}\z"))throw new Exception("无效结果编号");
        CaptureRequest req;
        if(!requests.TryGetValue(id,out req))requests[id]=req=new CaptureRequest{Id=id,Prompt=text};
        return req;
    }
    static bool Generated(string name){
        return name.Length<300 && Regex.IsMatch(name,@"\Amedia-generation-[\w.-]+\.(mp4|webm|mov|mp3|wav|m4a|ogg|flac|png|webp|jpe?g)\z",RegexOptions.IgnoreCase);
    }
    static bool IsFilm(string name){return Regex.IsMatch(name,@"\.(mp4|webm|mov)\z",RegexOptions.IgnoreCase);}
    static string MediaKind(string name){return IsFilm(name)?"video":Regex.IsMatch(name,@"\.(mp3|wav|ogg|m4a|flac)\z",RegexOptions.IgnoreCase)?"audio":"image";}
    async Task Restore(WebView2 view){
        foreach(var r in requests.Values.Where(r=>r.Armed&&r.Expires>DateTime.UtcNow).ToArray()){
            if(view!=web||!Muse(view.CoreWebView2.Source))return;
            await view.ExecuteScriptAsync("window.__mc?.resume("+json.Serialize(r.Id)+","+json.Serialize(r.Prompt)+","+json.Serialize(r.Baseline)+","+json.Serialize(r.Kind)+")");
        }
    }
    async Task Take(string id,string kind){
        if(web==null||web.CoreWebView2==null||!Muse(web.CoreWebView2.Source))throw new Exception("请打开包含结果的 Muse 对话");
        var req=Request(id,"");if(!String.IsNullOrEmpty(kind))req.Kind=kind;
        string value=await web.ExecuteScriptAsync("window.__mc?.take("+json.Serialize(id)+","+json.Serialize(req.Kind)+")");
        if(value=="\"busy\"")throw new Exception("正在收取，请稍候");
        if(value!="\"started\"")throw new Exception("未找到生成附件。请返回对话，滚动到成片卡片后再收取。");
    }
    void Receive(Msg m){
        var op=S(m,"op");
        if(op=="availability"){State(S(m,"label")=="ready"?"可填入":"请登录或打开对话");return;}
        CaptureRequest req;
        if(!requests.TryGetValue(S(m,"ticket"),out req)||req.Expires<DateTime.UtcNow)return;
        if(op=="note"){Post(new {evt="notice",label=S(m,"label")});return;}
        if(req.Kind=="text"){
            var answer=S(m,"text");
            if(op=="reverseReply"&&answer.Length>0&&answer.Length<=30000){
                Post(new {evt="reverseReply",ticket=req.Id,text=answer});
                requests.Remove(req.Id);
            }
            return;
        }
        if(op=="armed"&&!req.Armed){
            req.Armed=true;req.Baseline=m.ContainsKey("baseline")?m["baseline"]:null;
            Post(new {evt="waiting",ticket=req.Id});return;
        }

        var name=S(m,"name");
        if(!Generated(name))return;
        if(!String.IsNullOrEmpty(req.Kind)&&MediaKind(name)!=req.Kind)return;
        if(op=="expect"){
            req.Expected=name;
            Post(new {evt="receiving",ticket=req.Id});return;
        }
        if(op!="media"||name!=req.Expected||MediaKind(name)!=MediaKind("x."+S(m,"ext")))return;
        var file=Chunk(m,true) as string;
        if(file!=null)Publish(file,req,name);
    }
    // Never publish ambient network responses. A manual Muse save is linked only
    // when the exact generated attachment has already been chosen in this view.
    void OnDownload(WebView2 owner,CoreWebView2DownloadStartingEventArgs e){
        if(owner!=web||!Muse(owner.CoreWebView2.Source))return;
        string name=Regex.Replace(Path.GetFileName(e.ResultFilePath),@" \(\d+\)(?=\.[^.]+$)","");
        if(!Generated(name))return;
        var matching=requests.Values.Where(x=>x.Expected==name&&x.Expires>DateTime.UtcNow).ToArray();
        if(matching.Length!=1)return;
        var req=matching[0];var download=e.DownloadOperation;
        EventHandler<object> handler=null;
        handler=async (a,b)=>{
            if(download.State==CoreWebView2DownloadState.InProgress)return;
            download.StateChanged-=handler;
            if(download.State!=CoreWebView2DownloadState.Completed||web!=owner||!requests.ContainsKey(req.Id))return;
            try{
                var path=download.ResultFilePath;
                if(!String.Equals(Regex.Replace(Path.GetFileName(path),@" \(\d+\)(?=\.[^.]+$)",""),name,StringComparison.OrdinalIgnoreCase))return;
                byte[] head=new byte[16];
                using(var input=File.OpenRead(path))input.Read(head,0,head.Length);
                string file=NewId()+Path.GetExtension(name).ToLowerInvariant();
                if(!ValidMedia(head,file))return;
                await Task.Run(()=>File.Copy(path,Asset(file)));
                Publish(file,req,name);
            }catch{Post(new {evt="notice",label="下载已完成，请把原文件拖入画布。"});}
        };
        download.StateChanged+=handler;
    }
    async void Publish(string file,CaptureRequest req,string name){
        try{
            var path=Asset(file);
            string hash=await Task.Run(()=>{using(var sha=SHA256.Create())using(var fs=File.OpenRead(path))return BitConverter.ToString(sha.ComputeHash(fs)).Replace("-","");});
            CaptureRequest active;
            if(!requests.TryGetValue(req.Id,out active)||active!=req||name!=req.Expected){File.Delete(path);return;}
            requests.Remove(req.Id);
            Post(new {evt="result",file=file,ticket=req.Id,type=MediaKind(file),digest=hash});
            if(web!=null&&Muse(web.CoreWebView2.Source))
                await web.ExecuteScriptAsync("window.__mc?.done("+json.Serialize(req.Id)+","+json.Serialize(name)+")");
        }catch{Post(new {evt="notice",label="结果回收未完成，请确认画布或重新收取。"});}
    }
}
