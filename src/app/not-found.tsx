import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/80 p-6">
      <h1 className="font-display text-2xl font-bold text-slate-900">未找到会议记录</h1>
      <p className="mt-2 text-sm text-slate-600">你访问的会议详情不存在，可能已经被删除或链接无效。</p>
      <Link href="/" className="mt-4 inline-block text-sm font-semibold text-meetflow-teal hover:text-slate-900">
        返回首页
      </Link>
    </div>
  );
}
