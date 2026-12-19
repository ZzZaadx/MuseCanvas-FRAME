using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Security.Cryptography;
using System.Windows.Forms;
using System.Collections;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Diagnostics;
using System.Net.Http;
using System.Net.Http.Headers;
using Msg = System.Collections.Generic.Dictionary<string,object>;

partial class Studio {
    string Asset(string name) {
        if(name=="sample")return Path.Combine(Base,"ui","coast.png");
        if(!Regex.IsMatch(name,@"\A[a-f0-9]{32}(/[\w-]+)?\.(png|jpe?g|webp|gif|mp4|webm|mov|m4v|wav|mp3|m4a|ogg|flac)\z"))throw new Exception("无法识别素材");
        return Path.Combine(media,name);
    }
    static string NewId(){return Guid.NewGuid().ToString("N");}
    static bool ImageFile(string path){return Regex.IsMatch(path,@"\.(png|jpe?g|webp|gif)$");}
    object Pick(string kind) {
        using(var d=new OpenFileDialog()){
            d.Filter=kind=="audio"?"音频|*.mp3;*.wav;*.m4a;*.ogg;*.flac":kind=="video"?"视频|*.mp4;*.webm;*.mov;*.m4v":kind=="image"?"参考图|*.png;*.jpg;*.jpeg;*.webp;*.gif":"图片、视频或音频|*.mp3;*.wav;*.m4a;*.ogg;*.flac;*.png;*.jpg;*.jpeg;*.webp;*.gif;*.mp4;*.webm;*.mov;*.m4v";
            d.Multiselect=kind!="video";var items=new List<object>();
            if(d.ShowDialog(this)==DialogResult.OK)foreach(var file in d.FileNames){
                string name=NewId()+Path.GetExtension(file).ToLowerInvariant(); File.Copy(file,Asset(name));
                items.Add(new {file=name,name=Path.GetFileName(file),type=ImageFile(name)?"image":Regex.IsMatch(name,@"\.(wav|mp3|m4a|ogg|flac)$")?"audio":"video"});
            }
            return items;
        }
    }
    void Export(string file) {
        var path=Asset(file);
        using(var d=new SaveFileDialog()){d.FileName="Muse_"+DateTime.Now.ToString("yyyyMMdd_HHmmss")+Path.GetExtension(path);
            if(d.ShowDialog(this)==DialogResult.OK)File.Copy(path,d.FileName,true);}
    }
    class Upload {public string Path,File; public long Size; public int Index;}
    readonly Dictionary<string,Upload> transfers=new Dictionary<string,Upload>();
    object Chunk(Msg m,bool remote) {
        string key=(remote?"web:"+profile+":"+S(m,"ticket"):"canvas:")+S(m,"key");
        int index=Convert.ToInt32(m["index"]); Upload up;
        if(index==0){
            if(transfers.Count>=24)throw new Exception("导入任务过多，请稍后重试");
            var file=NewId()+"."+S(m,"ext");
            up=new Upload{Path=Asset(file)+".partial",File=file};
            transfers.Add(key,up);
        }
        if(!transfers.TryGetValue(key,out up)||index!=up.Index)throw new Exception("传输中断，请重新导入");
        try {
            var bytes=Convert.FromBase64String(S(m,"bytes"));up.Size+=bytes.Length;
            if(up.Size>512L*1024*1024)throw new Exception("超过 512 MB，请用文件选择器导入");
            if(remote && index==0 && !ValidMedia(bytes,up.File))throw new Exception("网页返回了不支持的媒体格式");
            using(var fs=File.Open(up.Path,FileMode.Append,FileAccess.Write))fs.Write(bytes,0,bytes.Length);
            up.Index++;
            if(!(bool)m["last"])return false;
            transfers.Remove(key);File.Move(up.Path,Asset(up.File));return up.File;
        }catch{transfers.Remove(key);if(File.Exists(up.Path))File.Delete(up.Path);throw;}
    }
    static bool ValidMedia(byte[] b,string name){
        if(b.Length<12)return false;
        var head=Encoding.ASCII.GetString(b,0,12);
        if(name.EndsWith(".wav"))return head.StartsWith("RIFF")&&head.EndsWith("WAVE");
        if(name.EndsWith(".mp3"))return head.StartsWith("ID3")||(b[0]==255&&(b[1]&224)==224);
        if(name.EndsWith(".flac"))return head.StartsWith("fLaC");
        if(name.EndsWith(".ogg"))return head.StartsWith("OggS");
        if(name.EndsWith(".m4a"))return head.Substring(4,4)=="ftyp";
        if(name.EndsWith(".mp4")||name.EndsWith(".mov"))return head.Substring(4,4)=="ftyp";
        if(name.EndsWith(".webm"))return b[0]==26&&b[1]==69&&b[2]==223&&b[3]==163;
        if(name.EndsWith(".png"))return b[0]==137&&head.Substring(1,3)=="PNG";
        if(name.EndsWith(".webp"))return head.EndsWith("WEBP");
        if(name.EndsWith(".jpg")||name.EndsWith(".jpeg"))return b[0]==255&&b[1]==216;
        return false;
    }
    async Task<object> Fill(Msg m) {
        var files=(IList)m["files"];var refs=new List<object>();long total=0;
        if(files.Count>8)throw new Exception("每次最多选择 8 份参考素材");
        foreach(string f in files){
            var path=Asset(f);
            total+=new FileInfo(path).Length;if(total>16*1024*1024)throw new Exception("参考素材合计超过 16 MB，请压缩后再试");
            string ext=Path.GetExtension(path).Substring(1);
            refs.Add(new {name="ref_"+(refs.Count+1)+"."+ext,mime=ImageFile(path)?"image/"+(ext=="jpg"?"jpeg":ext):MediaKind(path)=="audio"?"audio/"+(ext=="mp3"?"mpeg":ext=="m4a"?"mp4":ext):"video/"+(ext=="mov"?"quicktime":ext=="m4v"?"mp4":ext),bytes=Convert.ToBase64String(File.ReadAllBytes(path))});
        }
        var w=web;var request=new {submit=S(m,"submit")=="True",ticket=S(m,"ticket"),text=S(m,"text"),kind=S(m,"kind"),refs=refs};
        string reply=await w.ExecuteScriptAsync("if(location.origin==='https://muse.ai'||location.origin==='https://www.muse.ai'){window.__mc?.fill("+json.Serialize(request)+")}");
        if(w!=web||reply=="null")throw new Exception("请等待 Muse 网页加载完成，再点填入");
        var response=json.Deserialize<Msg>(reply);
        if(S(response,"error")!="")throw new Exception(S(response,"error"));
        Request(request.ticket,request.text).Kind=request.kind;return response;
    }
    void Atomic(string file,string value) {
        string path=Path.Combine(data,file);
        File.WriteAllText(path+".tmp",value,new UTF8Encoding(false));
        if(File.Exists(path))File.Replace(path+".tmp",path,path+".bak");else File.Move(path+".tmp",path);
    }
    void SaveState(string value){
        if(value.Length>10000000)throw new Exception("项目数据过大，未能保存");
        json.Deserialize<Msg>(value);Atomic("projects.json",value);
    }
    string LoadState(){
        string p=Path.Combine(data,"projects.json"); if(!File.Exists(p))return "";
        var raw=File.ReadAllText(p);try{json.Deserialize<Msg>(raw);return raw;}catch{return File.ReadAllText(p+".bak");}
    }
    Msg Config() {var p=Path.Combine(data,"writer.json");return File.Exists(p)?json.Deserialize<Msg>(File.ReadAllText(p)):new Msg();}
    object Settings(){var c=Config();return new {url=S(c,"url"),model=S(c,"model"),hasKey=S(c,"secret")!=""};}
    Uri Endpoint(string url){
        Uri u;
        if(!Uri.TryCreate(url.TrimEnd('/'),UriKind.Absolute,out u)||u.UserInfo!=""||u.Query!=""||u.Fragment!=""||
        !(u.Scheme=="https" || (u.Scheme=="http" && u.IsLoopback)))throw new Exception("请填写 HTTPS 接口地址，本机服务可以用 HTTP");
        return u.AbsolutePath.EndsWith("/chat/completions")?u:new Uri(u.AbsoluteUri.TrimEnd('/')+"/chat/completions");
    }
    void Configure(Msg m) {
        var old=Config();string url=S(m,"url").Trim(),model=S(m,"model").Trim(),key=S(m,"key").Trim();
        var path=Path.Combine(data,"writer.json");
        if(S(m,"clear")=="True"){foreach(var p in new[]{path,path+".bak",path+".tmp"})if(File.Exists(p))File.Delete(p);return;}
        Endpoint(url);if(model=="")throw new Exception("请填写模型名");
        string encrypted=key!=""?Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(key),null,DataProtectionScope.CurrentUser)):
            (S(old,"url")==url?S(old,"secret"):"");
        Atomic("writer.json",json.Serialize(new {url=url,model=model,secret=encrypted}));
        if(File.Exists(path+".bak"))File.Delete(path+".bak");
    }
    string AnalysisDir(string id){
        if(!Regex.IsMatch(id,@"\A[a-f0-9]{32}\z"))throw new Exception("分析编号无效");
        return Path.Combine(media,id);
    }
    async Task<string> Grab(Msg m){
        var dir=AnalysisDir(S(m,"dir"));
        int index=Convert.ToInt32(m["index"]);
        var src=Asset(S(m,"file"));
        if(index<0||index>10000000||!Regex.IsMatch(src,@"\.(mp4|mov|webm|m4v)$"))throw new Exception("帧号无效");
        string name="still_"+index+".png",path=Path.Combine(dir,name);
        if(!File.Exists(path)){
            var bin=Environment.GetEnvironmentVariable("FFMPEG_PATH");
            if(String.IsNullOrEmpty(bin)){
                bin=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"hyperframes","bin","ffmpeg.exe");
                if(!File.Exists(bin))bin="ffmpeg.exe";
            }
            var psi=new ProcessStartInfo(bin,"-v error -protocol_whitelist file,pipe -i \""+src+"\" -vf \"select=eq(n\\,"+index+")\" -frames:v 1 -an -y \""+path+"\""){UseShellExecute=false,CreateNoWindow=true};
            using(var proc=Process.Start(psi)){await Task.Run(()=>proc.WaitForExit());if(proc.ExitCode!=0||!File.Exists(path))throw new Exception("选帧失败，请重新选择");}
        }
        return S(m,"dir")+"/"+name;
    }
    object FrameContent(string text,string dir,int[] indices,string actor){
        var list=new List<object>();list.Add(new {type="text",text=text});
        var files=indices.Distinct().Take(String.IsNullOrEmpty(actor)?8:7).Select(index=>Path.Combine(AnalysisDir(dir),"still_"+index+".png")).ToList();
        if(!String.IsNullOrEmpty(actor)){
            var portrait=Asset(actor);
            if(!ImageFile(portrait))throw new Exception("请选择人物图片");
            files.Add(portrait);
        }
        foreach(var file in files)AppendPicture(list,file);
        return list;
    }
    void AppendPicture(List<object> list,string file){
            using(var img=System.Drawing.Image.FromFile(file)){
                double scale=Math.Min(1,640.0/Math.Max(img.Width,img.Height));
                using(var small=new System.Drawing.Bitmap(img,Math.Max(1,(int)(img.Width*scale)),Math.Max(1,(int)(img.Height*scale))))
                using(var buffer=new MemoryStream()){
                    small.Save(buffer,System.Drawing.Imaging.ImageFormat.Jpeg);
                    list.Add(new {type="image_url",image_url=new {url="data:image/jpeg;base64,"+Convert.ToBase64String(buffer.ToArray())}});
                }
            }
    }

    object FrameBrief(string text,string[] pictures){
        if(pictures.Length==0)return text;
        if(pictures.Length>8)throw new Exception("最多选择 8 张参考图");
        var parts=new List<object>{new {type="text",text=text}};
        foreach(var id in pictures){
            var file=Asset(id);
            if(!ImageFile(file))throw new Exception("请选择图片");
            if(file.EndsWith(".webp")){
                if(new FileInfo(file).Length>1024*1024)throw new Exception("请将大于 1 MB 的 WebP 转成 PNG，或取消勾选");
                parts.Add(new {type="image_url",image_url=new {url="data:image/webp;base64,"+Convert.ToBase64String(File.ReadAllBytes(file))}});
            }else{
                AppendPicture(parts,file);
            }
        }
        return parts;
    }

    async Task<string> WritePrompt(string text,string dir=null,int[] indices=null,string actor=null,string systemPrompt=null,string[] pictures=null) {
        var c=Config();if(S(c,"model")=="")throw new Exception("请先配置提示词助手");
        if(String.IsNullOrWhiteSpace(text)||text.Length>30000)throw new Exception("请输入 1 至 30000 字的创作意图");
        using(var h=new HttpClientHandler {AllowAutoRedirect=false})
        using(var client=new HttpClient(h)){
            client.Timeout=TimeSpan.FromSeconds(90);client.MaxResponseContentBufferSize=4*1024*1024;
            if(S(c,"secret")!="")client.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(S(c,"secret")),null,DataProtectionScope.CurrentUser)));
            var body=new {model=S(c,"model"),stream=false,messages=new object[]{
                new {role="system",content=systemPrompt!=null?systemPrompt:dir!=null?"按用户给出的复刻指令分析采样帧，完整输出拆解、方案A、方案B及英文干净首帧四栏。":"你是 Muse 影像提示词编辑。仅把用户的创作意图整理为可直接使用的一段中文图像或视频提示词。保留主体、时长、构图、时间点、镜头、声音和约束。不要回答其他问题，不添加分析或标题。"},
                new {role="user",content=pictures!=null?FrameBrief(text,pictures):dir==null?(object)text:FrameContent(text,dir,indices,actor)}}};
            using(var res=await client.PostAsync(Endpoint(S(c,"url")),new StringContent(json.Serialize(body),Encoding.UTF8,"application/json"))){
                if(!res.IsSuccessStatusCode)throw new Exception("模型接口返回 "+(int)res.StatusCode+"，请检查地址、密钥和模型");
                try{dynamic obj=json.DeserializeObject(await res.Content.ReadAsStringAsync());string result=obj["choices"][0]["message"]["content"];
                    if(String.IsNullOrWhiteSpace(result))throw new Exception();return result.Trim();}
                catch{throw new Exception("没有收到提示词文本，请检查接口兼容性");}
            }
        }
    }
    async Task<object> Analyze(string file) {
        var source=Asset(file);if(!Regex.IsMatch(file,@"\.(mp4|mov|m4v|webm)$"))throw new Exception("请选择视频");
        string part=NewId(),dir=Path.Combine(media,part);
        Directory.CreateDirectory(dir);
        var psi=new ProcessStartInfo("node.exe","\""+Path.Combine(Base,"engine","run.mjs")+"\" \""+source+"\" \""+dir+"\""){
            WorkingDirectory=Base,UseShellExecute=false,CreateNoWindow=true,RedirectStandardError=true,StandardErrorEncoding=Encoding.UTF8};
        var ff=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"hyperframes","bin");
        foreach(var name in new[]{"ffmpeg","ffprobe"})if(File.Exists(Path.Combine(ff,name+".exe"))&&String.IsNullOrEmpty(psi.EnvironmentVariables[name.ToUpper()+"_PATH"]))psi.EnvironmentVariables[name.ToUpper()+"_PATH"]=Path.Combine(ff,name+".exe");
        using(var p=new Process{StartInfo=psi}){
            try{p.Start();}catch{throw new Exception("视频复刻需要 Node.js 20 或更高版本");}
            string err=await p.StandardError.ReadToEndAsync();await Task.Run(()=>p.WaitForExit());
            if(p.ExitCode!=0)throw new Exception(err.Length>0?err.Substring(0,Math.Min(err.Length,240)):"复刻分析失败");
            return new {dir=part,report=json.DeserializeObject(File.ReadAllText(Path.Combine(dir,"analysis.json")))};
        }
    }
}
