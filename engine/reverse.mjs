import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { mkdir,writeFile } from "node:fs/promises";
import { join } from "node:path";
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";
function run(bin, args, signal, consume) {
    return new Promise((resolve, reject)=>{
        const child = spawn(bin, ["-protocol_whitelist","file,pipe",...args], {
            windowsHide: true
        });
        let stdout = "";
        let stderr = "";
        child.stdout.on("data", (chunk)=>{
            if(consume)consume(String(chunk));else stdout += String(chunk);
        });
        child.stderr.on("data", (chunk)=>{
            stderr += String(chunk);
        });
        child.on("error", reject);
        child.on("close", (code)=>resolve({
                code: code ?? -1,
                stdout,
                stderr
            }));
        signal?.addEventListener("abort", ()=>child.kill(), {
            once: true
        });
    });
}
export async function probeVideo(input, signal) {
    const { stdout } = await run(FFPROBE, [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height,r_frame_rate,avg_frame_rate,nb_frames,codec_name",
        "-show_entries",
        "format=duration",
        "-of",
        "json",
        input
    ], signal);
    const data = JSON.parse(stdout || "{}");
    const stream = data?.streams?.[0] ?? {};
    const fpsRaw = stream.avg_frame_rate || stream.r_frame_rate || "24/1";
    const [num, den] = fpsRaw.split("/").map(Number);
    const fps = den ? num / den : 24;
    const duration = Number(data?.format?.duration ?? 0);
    const width = Number(stream.width ?? 0);
    const height = Number(stream.height ?? 0);
    const frames = Number(stream.nb_frames ?? 0) || Math.round(duration * fps);
    const audioProbe = await run(FFPROBE, [
        "-v",
        "error",
        "-select_streams",
        "a:0",
        "-show_entries",
        "stream=codec_name",
        "-of",
        "json",
        input
    ], signal);
    const hasAudio = Boolean(JSON.parse(audioProbe.stdout || "{}")?.streams?.length);
    return {
        width,
        height,
        duration: Number(duration.toFixed(3)),
        fps: Number(fps.toFixed(3)),
        fpsRaw,
        frames,
        portrait: height > width,
        codec: stream.codec_name ?? "unknown",
        hasAudio,
        exceedsMuseNative: width > 1280 || height > 1280 || fps > 24.5
    };
}
export async function detectCuts(input, fps, duration, signal) {
    const { stderr } = await run(FFMPEG, [
        "-i",
        input,
        "-filter:v",
        "select='gt(scene,0.3)',showinfo",
        "-f",
        "null",
        "-"
    ], signal);
    const cuts = [
        {
            index: 0,
            at: 0,
            frame: 0
        }
    ];
    const pattern = /pts_time:\s*([\d.]+)/g;
    let match;
    while(match = pattern.exec(stderr)){
        const at = Number(match[1]);
        if (!Number.isFinite(at) || at <= 0.05 || at >= duration - 0.05) continue;
        if (cuts.some((cut)=>Math.abs(cut.at - at) < 0.1)) continue;
        cuts.push({
            index: cuts.length,
            at: Number(at.toFixed(3)),
            frame: Math.floor(at * fps)
        });
    }
    return cuts.sort((a, b)=>a.at - b.at);
}
export function stableBeat(peaks,bpm,interval){
    if(peaks.length<5||bpm<45||bpm>210||interval<=0)return false;
    let regular=0;
    for(let i=1;i<peaks.length;i++){
        const gap=peaks[i].at-peaks[i-1].at;
        if(Math.abs(gap-interval)<interval*.13)regular++;
    }
    return regular/(peaks.length-1)>=.7;
}
export async function analyzeAudio(input, dir, signal) {
    const audioFile = "audio_16k.wav";
    const target = join(dir, audioFile);
    const extract = await run(FFMPEG, [
        "-y",
        "-i",
        input,
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-c:a",
        "pcm_s16le",
        target
    ], signal);
    if (extract.code !== 0) return {
        hasAudio: false,
        bpm: 0,
        beatInterval: 0,
        peaks: []
    };
    const { stdout } = await run(FFMPEG, [
        "-i",
        target,
        "-af",
        "asetnsamples=n=160:p=1,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-",
        "-f",
        "null",
        "-"
    ], signal);
    const points = [];
    const ptPattern = /pts_time:([\d.]+)/;
    const rmsPattern = /RMS_level=(-?[\d.]+|-inf)/;
    const lines = stdout.split("\n");
    let currentTime = 0;
    for (const line of lines){
        const pt = ptPattern.exec(line);
        if (pt) currentTime = Number(pt[1]);
        const rms = rmsPattern.exec(line);
        if (rms) {
            const level = rms[1] === "-inf" ? -100 : Number(rms[1]);
            points.push({
                at: currentTime,
                level
            });
        }
    }
    if (!points.length) return {
        hasAudio: true,
        bpm: 0,
        beatInterval: 0,
        peaks: [],
        audioFile
    };
    const avg = points.reduce((sum, point)=>sum + point.level, 0) / points.length;
    const threshold = avg + 6;
    const peaks = [];
    for (let i=0;i<points.length;i++){
        const point=points[i];
        if (point.level < threshold || (i>0&&points[i-1].level>=threshold)) continue;
        const last = peaks[peaks.length - 1];
        if (last && point.at - last.at < 0.2) continue;
        peaks.push({
            at: Number(point.at.toFixed(3)),
            strength: Number((point.level - avg).toFixed(1))
        });
    }
    let bpm = 0;
    let beatInterval = 0;
    if (peaks.length >= 2) {
        const gaps = peaks.slice(1).map((peak, index)=>peak.at - peaks[index].at).filter((gap)=>gap > 0.2);
        if (gaps.length) {
            const median = gaps.sort((a, b)=>a - b)[Math.floor(gaps.length / 2)];
            beatInterval = Number(median.toFixed(3));
            bpm = Math.round(60 / median);
        }
    }
    if(!stableBeat(peaks,bpm,beatInterval)){
        bpm=0;beatInterval=0;peaks.length=0;
    }
    return {
        hasAudio: true,
        bpm,
        beatInterval,
        peaks: peaks.slice(0, 40),
        audioFile
    };
}
export async function extractFrames(input, dir, duration, fps, signal) {
    const frames = [];
    const firstAt = Math.min(0.1, duration / 2);
    const firstName = "first_frame_clean.png";
    const first = await run(FFMPEG, [
        "-y",
        "-ss",
        String(firstAt),
        "-i",
        input,
        "-frames:v",
        "1",
        "-q:v",
        "2",
        join(dir, firstName)
    ], signal);
    if (first.code === 0 && existsSync(join(dir,firstName))) frames.push({
        at: firstAt,
        file: firstName
    });
    const count = Math.min(48,Math.max(8,Math.ceil(duration/2)));
    for(let index = 0; index < count; index += 1){
        const at = Number((duration / count * (index + 0.5)).toFixed(2));
        const file = `frame_${String(index).padStart(2, "0")}_${String(at).replace(".", "_")}s.png`;
        const result = await run(FFMPEG, [
            "-y",
            "-ss",
            String(at),
            "-i",
            input,
            "-frames:v",
            "1",
            "-q:v",
            "3",
            join(dir, file)
        ], signal);
        if (result.code === 0 && existsSync(join(dir,file))) frames.push({
            at,
            file
        });
    }
    return {
        frames,
        firstFrame: frames[0]?.file
    };
}
export async function buildContactSheet(dir, frames, signal) {
    const inputs = frames.filter((frame)=>frame.file !== "first_frame_clean.png").slice(0, 8);
    if (inputs.length < 2) return undefined;
    const args = [
        "-y"
    ];
    for (const frame of inputs)args.push("-i", join(dir, frame.file));
    const filter = inputs.map((_, index)=>`[${index}:v]scale=320:-1,drawtext=text='${inputs[index].at}s':x=8:y=8:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.5[v${index}]`).join(";") + ";" + inputs.map((_, index)=>`[v${index}]`).join("") + `xstack=inputs=${inputs.length}:layout=0_0|w0_0|w0+w1_0|w0+w1+w2_0|0_h0|w0_h0|w0+w1_h0|w0+w1+w2_h0[out]`;
    const name = "contact_sheet.png";
    const result = await run(FFMPEG, [
        ...args,
        "-filter_complex",
        filter,
        "-map",
        "[out]",
        join(dir, name)
    ], signal);
    return result.code === 0 && existsSync(join(dir,name)) ? name : undefined;
}
import {planSegments} from '../ui/duration.js';
export {planSegments};

async function timeline(input,dir,signal){
    const data=[];
    let pending='',row;
    function parse(line){
        if(line.startsWith('frame:')){
            const t=Number(line.split('pts_time:')[1]);
            row=[t,0,0];
            if(Number.isFinite(t))data.push(row);
        }else if(row&&line.includes('.YAVG='))row[1]=Math.round(+line.split('=')[1]*100/255);
        else if(row&&line.includes('.YDIF='))row[2]=Math.round(+line.split('=')[1]*1000/255)/10;
    }
    const result=await run(FFMPEG,['-v','error','-i',input,'-an','-vf','scale=96:54,format=yuv420p,signalstats,metadata=print:file=-','-f','null','-'],signal,chunk=>{
        const lines=(pending+chunk).split('\n');
        pending=lines.pop();
        for(const line of lines)parse(line);
    });
    if(pending)parse(pending);
    if(result.code!==0)throw Error('逐帧分析失败，请检查视频编码');
    if(!data.length)throw Error('无法读取视频时间戳');
    const first=data[0][0];
    for(const point of data)point[0]=+(point[0]-first).toFixed(6);
    await writeFile(join(dir,'timeline.json'),JSON.stringify(data));
    return data.length;
}
export async function reverseVideo(input, workDir, signal) {
    await mkdir(workDir, {
        recursive: true
    });
    const warnings = [];
    const probe = await probeVideo(input, signal);
    if (!Number.isFinite(probe.duration) || probe.duration <= 0 || !probe.width || !probe.height) throw new Error("读不到视频信息，请确认文件可用");
    
    if (!probe.hasAudio) warnings.push("原片无音轨。");
    const cuts = await detectCuts(input, probe.fps, probe.duration, signal);
    const audio = await analyzeAudio(input, workDir, signal);
    const { frames, firstFrame } = await extractFrames(input, workDir, probe.duration, probe.fps, signal);
    const frameCount=await timeline(input,workDir,signal);
    const sheetPages=[];
    const filter="fps=2,scale=360:320:force_original_aspect_ratio=decrease,pad=360:320:(ow-iw)/2:(oh-ih)/2,drawtext=text='%{pts}':x=9:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.6,tile=4x3";
    const pages=await run(FFMPEG,['-v','error','-y','-i',input,'-an','-vf',filter,'-q:v','3',join(workDir,'page_%04d.jpg')],signal);
    if(!pages.code)for(let page=1;;page++){
        const file='page_'+String(page).padStart(4,'0')+'.jpg';
        if(!existsSync(join(workDir,file)))break;
        sheetPages.push(file);
    }
    const contactSheet=sheetPages[0]||await buildContactSheet(workDir, frames, signal);
    if(contactSheet&&!sheetPages.length)sheetPages.push(contactSheet);
    const segments = planSegments(probe.duration, cuts);
    if (audio.bpm) warnings.push(`检测到约 ${audio.bpm} BPM，每拍 ${audio.beatInterval} 秒；强拍 ${audio.peaks.length} 个，卡点请对齐这些时间。`);
    if (segments.length > 1) warnings.push(`原片 ${probe.duration} 秒按 4–30 秒分段，已拆成 ${segments.length} 段，第 2 段起用上一段末帧接续。`);
    const suggestedTier = cuts.length <= 1 && probe.duration <= 30 ? "micro" : "motion";
    return {
        probe,
        cuts,
        beats: audio,
        contactSheet,sheetPages,
        frames,
        segments,
        suggestedTier,frameCount,
        firstFrame,
        warnings
    };
}
