import { reverseVideo } from './reverse.mjs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const [, , input, dir] = process.argv;
try {
  const report = await reverseVideo(input, dir);
  if (!report.frames.length) throw new Error('没有读到可用画面，请检查视频编码。');
  await writeFile(join(dir, 'analysis.json'), JSON.stringify(report, null, 2));
} catch (error) {
  console.error(error.code === 'ENOENT' ? '未找到 FFmpeg 或 FFprobe，请检查安装路径。' : error.message);
  process.exitCode=1;
}
