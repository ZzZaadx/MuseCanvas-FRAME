using System;
using System.IO;
using System.Windows.Forms;
using System.Collections;
using System.Linq;
using Msg=System.Collections.Generic.Dictionary<string,object>;

partial class Studio {
    // Only a previously trashed record in the saved library can be purged.
    // Do not accept a path from the web panel or remove an analysis directory.
    void PurgeAsset(string file){
        if(file=="sample")throw new Exception("示例素材不能删除");
        string path=Asset(file),raw=LoadState();
        var state=json.Deserialize<Msg>(raw);
        var assets=((IList)state["assets"]).Cast<Msg>().ToList();
        var target=assets.SingleOrDefault(x=>S(x,"file")==file);
        long deletedAt;
        if(target==null||!long.TryParse(S(target,"deletedAt"),out deletedAt)||deletedAt<=0)
            throw new Exception("请先将该素材移入最近删除");
        foreach(Msg project in (IList)state["projects"]){
            foreach(Msg node in (IList)project["nodes"]){
                object report;
                if(S(node,"file")==file ||
                    (node.TryGetValue("report",out report)&&report is Msg &&
                     file.StartsWith(S((Msg)report,"dir")+"/",StringComparison.Ordinal)))
                    throw new Exception("画布或复刻记录仍在使用该素材，请先移除引用");
            }
        }
        var parent=Path.GetDirectoryName(path);
        if((File.GetAttributes(media)&FileAttributes.ReparsePoint)!=0 ||
           (Directory.Exists(parent)&&(File.GetAttributes(parent)&FileAttributes.ReparsePoint)!=0))
            throw new Exception("无法删除链接目录中的文件");
        assets.Remove(target);
        state["assets"]=assets;
        SaveState(json.Serialize(state));
        try {
            if(Directory.Exists(parent)) File.Delete(path);
        } catch {
            SaveState(raw);
            throw new Exception("素材可能被占用，关闭预览后重试");
        }
    }
    void CopyAsset(string file){
        var path=Asset(file);
        if(!File.Exists(path))throw new Exception("素材文件已丢失");
        var obj=new DataObject();
        obj.SetData(DataFormats.FileDrop,new string[]{path});
        Clipboard.SetDataObject(obj,true,5,100);
    }
}
