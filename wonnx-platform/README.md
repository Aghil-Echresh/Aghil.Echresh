# WONNX Platform (فارسی)

رابط فارسی برای اجرای مدل‌های ONNX در مرورگر با بسته WebAssembly رسمی WONNX.

## امکانات
- بارگذاری فایل محلی ONNX و نگه‌داشتن داده‌ها در مرورگر
- اجرای استنتاج از طریق WASM ساخته‌شده مستقیم از سورس رسمی WONNX (به‌دلیل نبود انتشار npm نسخه 0.5.1)
- بررسی اولیه در دسترس بودن WebGPU
- نمونه آزمایشی رسمی `single_relu.onnx`
- نمایش خروجی، زمان اجرا، گزارش و خطاها
- طراحی واکنش‌گرا و پوسته قابل نصب PWA

## اجرا در توسعه
نیازمند Node.js 20، Rust و هدف `wasm32-unknown-unknown`:

ابتدا موتور WASM را از سورس رسمی بسازید (مطابق workflow انتشار):

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-pack --locked
cd wonnx-source
RUSTFLAGS=--cfg=web_sys_unstable_apis wasm-pack build --target web -d ../wonnx-platform/src/public/wonnx --out-name wonnx --scope webonnx ./wonnx-wasm
cd ../wonnx-platform
npm install
npm run build
npm test
npm run dev
``

در انتشار GitHub Actions این مراحل به‌صورت خودکار انجام می‌شوند.

## انتشار
خروجی Vite در همین پوشه ساخته می‌شود تا GitHub Pages بتواند آن را در مسیر زیر ارائه کند:

`https://aghil-echresh.github.io/Aghil.Echresh/wonnx-platform/`

## روش استفاده
1. صفحه را با مرورگر دارای WebGPU و از طریق HTTPS باز کنید.
2. فایل ONNX را انتخاب کنید یا «اجرای مدل آزمایشی ReLU» را بزنید.
3. نام ورودی و مقادیر float32 را وارد کنید.
4. اجرای استنتاج را بزنید و خروجی را بررسی کنید.

برای نمونه ReLU، ورودی `x` با مقادیر `13, -37` باید خروجی `y = [13, 0]` بدهد.

## محدودیت‌های فنی مهم
- WONNX نسخه 0.5.1 و مخزن بالادستی بایگانی شده‌اند؛ این برنامه آن‌ها را فورک یا به‌روزرسانی نمی‌کند.
- رابط فعلی نام و شکل tensorهای ورودی را از گراف ONNX استخراج نمی‌کند؛ باید نام و تعداد عناصر را از مستندات مدل بدانید.
- پوشش عملگرهای ONNX کامل نیست. مدل‌های دارای عملگر پشتیبانی‌نشده یا شکل‌های پویا ممکن است بارگذاری/اجرا نشوند.
- ورودی‌های 64 بیتی، بعضی ورودی‌های ثانویه پویا و محدودیت‌های MatMul/Gemm طبق مستندات موتور وجود دارند.
- WebGPU در همه مرورگرها/گوشی‌ها فعال نیست. این برنامه در نبود آن به‌صورت خودکار به CPU یا موتور جایگزین سوییچ نمی‌کند.
- پوسته PWA قابلیت ذخیره فایل‌های رابط را دارد؛ دانلود مدل آزمایشی و اجرای مدل به اتصال اولیه اینترنت و WebGPU نیاز دارد.

## منابع و مجوز
- موتور: https://github.com/webonnx/wonnx
- بسته WASM: https://www.npmjs.com/package/@webonnx/wonnx-wasm
- کد رابط این پوشه تحت MIT منتشر می‌شود؛ موتور بالادستی تحت MIT یا Apache-2.0 است.
