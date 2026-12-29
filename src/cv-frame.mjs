// Called only for the configured ONTOP origin. Keep the application entirely on ONTOP.
export function renderCVFrame(url) {
  const href = url.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<title>Tạo CV · FINNIE HR × ONTOP</title>
<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/fonts/Nunito_Sans-200-5.BWQ3gi2K.woff2">
<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/fonts/Nunito_Sans-200-3.BhFYcaJr.woff2">
<link rel="preload" as="image" href="/assets/finnie-reef.webp" fetchpriority="high">
<link rel="stylesheet" href="/css/ocean-poses.css?rev=compat-1">
<script defer src="/js/ocean-life.js?rev=compat-1"></script>
<script defer src="/js/ocean-lite.js?rev=compat-1"></script>
<link rel="icon" href="/assets/finnie-logo.webp">
<link rel="stylesheet" href="/css/fonts.css">
<link rel="stylesheet" href="/css/finnie-nav.css">
<link rel="stylesheet" href="/css/cv-frame.css?rev=phone-1">
<script defer src="/js/finnie-nav.js"></script>
<script defer src="/js/cv-frame.js?rev=flow-1"></script>
<script defer src="/js/telegram-links.js"></script>
</head>
<body>
<div class="water" aria-hidden="true"><div class="shoal cv-sea">
    <canvas class="ocean-pose" data-fish="shark" width="208" height="78" style="--x:0.075;--y:0.18;--face:-1"></canvas>
    <canvas class="ocean-pose" data-fish="dolphin" width="224" height="94" style="--x:0.913;--y:0.28;--face:1"></canvas>
    <canvas class="ocean-pose" data-fish="manta" width="178" height="178" style="--x:0.91;--y:0.62;--face:1"></canvas>
    <canvas class="ocean-pose" data-fish="clownfish" width="78" height="52" style="--x:0.069;--y:0.81;--face:-1"></canvas>
    <canvas class="ocean-pose" data-fish="bluetang" width="104" height="62" style="--x:0.94;--y:0.89;--face:1"></canvas>
    <canvas class="ocean-pose" data-fish="butterfly" width="96" height="68" style="--x:0.09;--y:0.38;--face:1"></canvas>
    <canvas class="ocean-pose" data-fish="anthias" width="68" height="44" style="--x:0.034;--y:0.52;--face:-1"></canvas>
    <canvas class="ocean-pose" data-fish="yellowtang" width="96" height="62" style="--x:0.9;--y:0.105;--face:1"></canvas>
  </div></div>
<header class="fn-header">
  <div class="fn-bar">
    <a class="fn-brand" href="/" aria-label="FINNIE HR · Về trang chủ"><img src="/assets/finnie-logo.webp" alt="" width="44" height="50"><span>FINNIE <b>HR</b></span></a>
    <nav class="fn-nav" aria-label="Điều hướng chính">
      <button class="fn-menu" type="button" aria-label="Menu" aria-expanded="false" aria-controls="fn-more"><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button>
      <div class="fn-more" id="fn-more">
        <a class="fn-link fn-jobs" href="/#jobs"><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 12q10 4 20 0M12 13v3"/></svg>Việc làm</a>
        <a class="fn-link fn-typing" href="/typing/"><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="5" width="21" height="14" rx="3"/><path d="M5 9h.1M8.5 9h.1M12 9h.1M15.5 9h.1M19 9h.1M5 12h.1M8.5 12h.1M12 12h.1M15.5 12h.1M19 12h.1M8 15.5h8"/></svg>Đánh máy</a>
        <a class="fn-link fn-cv" href="/cv" aria-current="page"><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6ZM14 2v6h6M8 12h8M8 16h6"/></svg>Tạo CV</a>
        <a class="fn-link fn-benefits" href="/#phuc-loi"><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C12 5 10 2 7.5 2a3 3 0 0 0 0 6H12Zm0 0c0-3 2-6 4.5-6a3 3 0 0 1 0 6H12Z"/></svg>Phúc lợi</a>
        <a class="fn-link fn-policy" href="/#chinh-sach"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5Z"/><path d="m8.5 11.5 2.5 2.5 4.5-5"/></svg>Chính sách</a>
        <div class="fn-actions"><a class="fn-hr" href="/go/telegram/hr" target="_blank" rel="noopener noreferrer"><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 18-7-4 18-6-5-4 2 1-5-5-3ZM8 13l8-5-5 8"/></svg>Liên hệ HR</a></div>
      </div>
    </nav>
  </div>
</header>
<main>
 <div class="toolbar">
   <div class="origin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 5.5v6q0 7 9 10.5 9-3.5 9-10.5v-6Z"/><path d="m8 12 3 3 5-6"/></svg>
    <span>Hồ sơ gửi <span class="extra">trực tiếp </span>đến <strong>ONTOP</strong></span>
   </div>
 </div>
 <div class="form">
  <div class="loading" hidden role="status">Đang tải biểu mẫu ONTOP…</div>
  <iframe src="${href}" title="Biểu mẫu ứng tuyển ONTOP" referrerpolicy="no-referrer"></iframe>
 </div>
</main>

</body></html>`;
}
