# WONNX Chat Platform

پلتفرم چت فارسی با اجرای محلی مدل‌های زبانی ONNX در مرورگر، با موتور ترکیبی WebGPU و CPU/WASM.

## معماری

- رابط: JavaScript + Vite + PWA
- لایه مدل و tokenizer: Hugging Face Transformers.js
- موتور استنتاج: ONNX Runtime Web
- حالت GPU: WebGPU با وزن کم‌حجم q4f16 در صورت پشتیبانی مدل
- حالت جایگزین: WebAssembly روی CPU با وزن q4 یا q8
- پردازش پیام‌ها در مرورگر انجام می‌شود؛ پیام‌ها به API چت یا سرور اختصاصی ارسال نمی‌شوند.

## مدل پیش‌فرض و سازگاری

مدل پیشنهادی آغازین:

- onnx-community/Qwen3-0.6B-Instruct-ONNX
- وظیفه: text-generation
- فایل‌های ONNX و tokenizer در مخزن مدل قرار دارند.
- مدل دارای نسخه‌های کوانتیزه q4 و q4f16 است؛ وزن q4f16 برای مسیر GPU و q4/q8 برای مسیر CPU انتخاب می‌شود.
- مدل جایگزین: onnx-community/Qwen3-0.6B-ONNX

پلتفرم پیش از بارگذاری از ModelRegistry.get_available_dtypes() برای بررسی وجود وزن‌های ONNX استفاده می‌کند. این بررسی، سازگاری اولیه مخزن و فایل‌های مدل را تأیید می‌کند؛ تضمین اجرای موفق روی همه دستگاه‌ها نیست. موفقیت نهایی به حافظه آزاد، مرورگر، GPU، نسخه runtime و عملگرهای مدل وابسته است.

## اجرا در توسعه

نیازمند Node.js 20 یا جدیدتر:

~~~bash
cd wonnx-platform
npm install
npm run dev
~~~

ساخت و آزمون:

~~~bash
npm run build
npm test
~~~

## انتشار GitHub Pages

Workflow مخزن در .github/workflows/pages.yml با تغییرات پوشه wonnx-platform اجرا می‌شود. خروجی این برنامه در مسیر زیر منتشر می‌شود:

https://aghil-echresh.github.io/Aghil.Echresh/wonnx-platform/

## استفاده

1. سایت را با Chrome یا مرورگر سازگار و از طریق HTTPS باز کنید.
2. مدل را انتخاب و «بررسی سازگاری ONNX» را اجرا کنید.
3. «بارگذاری مدل» را بزنید و برای دریافت اولیه وزن‌ها صبر کنید.
4. سؤال خود را در بخش گفت‌وگو بنویسید.
5. وضعیت موتور فعال در بالای صفحه مشخص می‌شود: WebGPU یا CPU/WASM.

## محدودیت‌ها و نکات مهم

- دریافت اولیه مدل به اینترنت نیاز دارد. حجم مدل کوانتیزه همچنان چندصد مگابایت است.
- اجرای مدل ۰.۶ میلیارد پارامتری روی گوشی‌های میان‌رده ممکن است کند باشد یا با کمبود حافظه مواجه شود. محدود کردن طول پاسخ به کاهش فشار حافظه کمک می‌کند.
- WebGPU در مرورگرها و سخت‌افزارهای مختلف رفتار یکسانی ندارد؛ در صورت شکست راه‌اندازی یا تولید پاسخ با GPU، برنامه مسیر CPU/WASM را امتحان می‌کند.
- حالت CPU از نظر سازگاری گسترده‌تر است، اما برای تولید متن طولانی می‌تواند بسیار کند باشد.
- بررسی سازگاری فقط وجود وزن ONNX و dtypeهای منتشرشده را کنترل می‌کند، نه بنچمارک یا تضمین اجرای تمام اپراتورها.
- فایل‌های مدل از Hugging Face دریافت می‌شوند. متن گفت‌وگو به سرور مدل ارسال نمی‌شود، اما دانلود مدل و درخواست‌های فایل به میزبان مدل متصل هستند.
- داده گفت‌وگو در حافظه صفحه نگهداری می‌شود و با تازه‌سازی صفحه پاک می‌شود.

## منابع

- Transformers.js: https://huggingface.co/docs/transformers.js
- ONNX Runtime Web: https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- مدل Qwen3 Instruct ONNX: https://huggingface.co/onnx-community/Qwen3-0.6B-Instruct-ONNX
- مدل Qwen3 ONNX: https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX
- WONNX upstream (آرشیوشده و صرفاً آزمایشی): https://github.com/webonnx/wonnx

## مجوز

کد این رابط تحت MIT است. مجوز و شرایط مدل‌ها و وابستگی‌ها را در مخازن رسمی آن‌ها بررسی کنید.
