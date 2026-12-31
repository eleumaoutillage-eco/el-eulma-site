import { GoogleGenAI } from '@google/genai';
import { getPlatformEnv, requireManager } from '../lib/platformEnv.js';

const getAiClient = () => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw Object.assign(new Error('مفتاح الذكاء الاصطناعي غير مفعّل في إعدادات الخادم (GEMINI_API_KEY)'), { statusCode: 503 });
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = String(body.action || '');

    if (action === 'generateProduct') {
      const { platformUrl, platformAnon } = getPlatformEnv();
      if (!platformUrl || !platformAnon) {
        res.status(500).json({ error: 'إعدادات Supabase ناقصة على الخادم' });
        return;
      }
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      await requireManager(token);

      const productName = String(body.name || '').trim().slice(0, 120);
      const category = String(body.category || 'عام').trim().slice(0, 60);
      if (!productName) {
        res.status(400).json({ error: 'اسم المنتج مطلوب' });
        return;
      }

      const ai = getAiClient();
      const textInt = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        input: `أريد بيع منتج اسمه "${productName}" في فئة "${category}". اكتب ملخصاً تسويقياً عربياً جذاباً لا يتجاوز 4 أسطر، واكتب 3 أوصاف صورية بالإنجليزية لاستوديو تصوير احترافي بخلفية نظيفة.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              description: { type: 'string' },
              imagePrompts: {
                type: 'array',
                items: { type: 'string' },
                description: 'Exactly 3 distinct studio photography prompts in English'
              }
            },
            required: ['description', 'imagePrompts']
          }
        }
      });

      const parsed = JSON.parse((textInt.output_text || '{}').trim() || '{}');
      const description = String(parsed.description || '').trim();
      const prompts = Array.isArray(parsed.imagePrompts) ? parsed.imagePrompts.slice(0, 3) : [];
      const images = [];

      if (body.includeImages !== false && prompts.length > 0) {
        for (const p of prompts) {
          try {
            const imgResp = await ai.models.generateContent({
              model: 'gemini-3.1-flash-lite-image',
              contents: `Studio commercial product photography: ${String(p).slice(0, 350)}`
            });
            const parts = imgResp?.candidates?.[0]?.content?.parts || [];
            const inline = parts.find((part) => part?.inlineData?.data);
            if (inline?.inlineData?.data) {
              const mime = inline.inlineData.mimeType || 'image/png';
              images.push(`data:${mime};base64,${inline.inlineData.data}`);
            }
          } catch (imgErr) {
            console.warn('AI product image step skipped:', imgErr?.message || imgErr);
            break;
          }
        }
      }

      res.status(200).json({ description, images });
      return;
    }

    if (action === 'recommend') {
      const catalog = Array.isArray(body.products) ? body.products.slice(0, 30) : [];
      const currentName = String(body.currentName || '').trim().slice(0, 100);
      if (catalog.length === 0) {
        res.status(200).json({ ids: [] });
        return;
      }

      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(200).json({ ids: catalog.slice(0, 3).map((p) => String(p.id)) });
        return;
      }

      try {
        const ai = getAiClient();
        const list = catalog.map((p) => `${String(p.id).slice(0, 40)}: ${String(p.name || '').slice(0, 80)} (${String(p.category || '').slice(0, 40)})`).join('\n');
        const resp = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          store: false,
          input: `لديك قائمة المنتجات التالية:\n${list}\n${currentName ? `المستخدم يشاهد حالياً: ${currentName}. ` : ''}اختر فقط معرفات 3 منتجات مكملة.`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                ids: { type: 'array', items: { type: 'string' } }
              },
              required: ['ids']
            }
          }
        });
        const parsed = JSON.parse((resp.output_text || '{}').trim() || '{}');
        const ids = Array.isArray(parsed.ids) ? parsed.ids.map(String).slice(0, 3) : [];
        res.status(200).json({ ids: ids.length > 0 ? ids : catalog.slice(0, 3).map((p) => String(p.id)) });
      } catch {
        res.status(200).json({ ids: catalog.slice(0, 3).map((p) => String(p.id)) });
      }
      return;
    }

    if (action === 'generateLandingPage') {
      const { platformUrl, platformAnon } = getPlatformEnv();
      if (!platformUrl || !platformAnon) {
        res.status(500).json({ error: 'إعدادات Supabase ناقصة على الخادم' });
        return;
      }
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      await requireManager(token);

      const productName = String(body.name || '').trim().slice(0, 120);
      const category = String(body.category || 'عام').trim().slice(0, 60);
      const price = Number(body.price) || 0;
      const oldPrice = Number(body.oldPrice) || 0;
      const description = String(body.description || '').trim().slice(0, 600);
      const sizes = Array.isArray(body.sizes) ? body.sizes.map(s => String(s).trim()).filter(Boolean).slice(0, 12) : [];
      const colors = Array.isArray(body.colors)
        ? body.colors.map(c => (typeof c === 'string' ? c : c?.name || '')).map(s => String(s).trim()).filter(Boolean).slice(0, 12)
        : [];

      if (!productName) {
        res.status(400).json({ error: 'اسم المنتج مطلوب لتوليد صفحة الهبوط' });
        return;
      }

      const detailsLines = [
        `اسم المنتج: ${productName}`,
        `الفئة: ${category}`,
        price > 0 ? `السعر: ${price.toLocaleString('en-US')} د.ج` : '',
        oldPrice > price && price > 0 ? `السعر قبل التخفيض: ${oldPrice.toLocaleString('en-US')} د.ج` : '',
        sizes.length > 0 ? `المقاسات المتوفرة: ${sizes.join('، ')}` : '',
        colors.length > 0 ? `الألوان المتوفرة: ${colors.join('، ')}` : '',
        description ? `الوصف الحالي: ${description}` : ''
      ].filter(Boolean).join('\n');

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction: 'أنت خبير تصميم صفحات هبوط (Landing Pages) ومبيعات إلكترونية باللغة العربية الفصحى السلسة والمقنعة لمتاجر الدفع عند الاستلام في الجزائر (توصيل لـ 58 ولاية). اكتب محتوى صفحة هبوط مرتب وواضح يرفع معدل التحويل بدون مبالغة أو وعود كاذبة.',
        input: `أنشئ محتوى صفحة هبوط بيع احترافية وكاملة لهذا المنتج:\n${detailsLines}\n\nأريد JSON منظماً يحتوي:\n1. badge: شارة علوية قصيرة (مثال: توصيل 58 ولاية • الدفع عند الاستلام).\n2. headline: عنوان رئيسي جذاب وقوي يركّز على الفائدة الأساسية.\n3. subheadline: عنوان فرعي يوضح القيمة خلال سطر أو سطرين.\n4. problem: وصف موجز للمشكلة أو الحاجة التي يحلها المنتج.\n5. solution: كيف يقدّم هذا المنتج الحل العملي بأفضل قيمة.\n6. benefits: 4 مميزات رئيسية (لكل ميزة title و desc).\n7. faqs: 3 أسئلة شائعة مع إجابات مطمئنة حول الاستعمال والتوصيل والدفع عند الاستلام (q و a).\n8. guarantee: عبارة ضمان وثقة قصيرة.\n9. ctaText: نص زر الطلب المباشر.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              badge: { type: 'string', description: 'Short top trust/promo badge in Arabic' },
              headline: { type: 'string', description: 'High-converting main hero headline in Arabic' },
              subheadline: { type: 'string', description: 'Clear 1-2 line subheadline in Arabic' },
              problem: { type: 'string', description: 'Customer problem addressed by the product in Arabic' },
              solution: { type: 'string', description: 'How the product solves it in Arabic' },
              benefits: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    desc: { type: 'string' }
                  },
                  required: ['title', 'desc']
                },
                description: '4 product benefits'
              },
              faqs: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    q: { type: 'string' },
                    a: { type: 'string' }
                  },
                  required: ['q', 'a']
                },
                description: '3 customer FAQs'
              },
              guarantee: { type: 'string', description: 'Short guarantee/trust note in Arabic' },
              ctaText: { type: 'string', description: 'Call to action button label in Arabic' }
            },
            required: ['badge', 'headline', 'subheadline', 'problem', 'solution', 'benefits', 'faqs', 'guarantee', 'ctaText']
          }
        }
      });

      const parsed = JSON.parse((interaction.output_text || '{}').trim() || '{}');
      res.status(200).json({
        badge: String(parsed.badge || 'توصيل سريع 58 ولاية • الدفع عند الاستلام').trim(),
        headline: String(parsed.headline || productName).trim(),
        subheadline: String(parsed.subheadline || description || '').trim(),
        problem: String(parsed.problem || '').trim(),
        solution: String(parsed.solution || '').trim(),
        benefits: Array.isArray(parsed.benefits)
          ? parsed.benefits.slice(0, 4).map(b => ({
              title: String(b?.title || '').trim(),
              desc: String(b?.desc || '').trim()
            })).filter(b => b.title || b.desc)
          : [],
        faqs: Array.isArray(parsed.faqs)
          ? parsed.faqs.slice(0, 4).map(f => ({
              q: String(f?.q || '').trim(),
              a: String(f?.a || '').trim()
            })).filter(f => f.q || f.a)
          : [],
        guarantee: String(parsed.guarantee || 'معاينة المنتج قبل الدفع عند الاستلام مع خدمة زبائن متواصلة').trim(),
        ctaText: String(parsed.ctaText || 'اطلب الآن — الدفع عند الاستلام').trim()
      });
      return;
    }

    if (action === 'describeFromImage') {
      const { platformUrl, platformAnon } = getPlatformEnv();
      if (!platformUrl || !platformAnon) {
        res.status(500).json({ error: 'إعدادات Supabase ناقصة على الخادم' });
        return;
      }
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      await requireManager(token);

      const rawDataUrl = String(body.imageDataUrl || '').trim();
      const match = rawDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\r\n]+)$/i);
      if (!match) {
        res.status(400).json({ error: 'يرجى رفع صورة منتج صالحة (PNG / JPG / WEBP) لتحليلها وتوليد الوصف' });
        return;
      }
      const mimeRaw = match[1].toLowerCase();
      const mimeType = mimeRaw === 'image/jpg' ? 'image/jpeg' : mimeRaw;
      const base64Data = match[2].replace(/\s+/g, '');
      if (base64Data.length > 7 * 1024 * 1024) {
        res.status(400).json({ error: 'حجم الصورة كبير جداً، يرجى اختيار صورة أصغر من 5 ميجابايت' });
        return;
      }

      const productName = String(body.name || '').trim().slice(0, 120);
      const category = String(body.category || 'عام').trim().slice(0, 60);

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction: 'أنت خبير تجارة إلكترونية وكتابة أوصاف منتجات احترافية باللغة العربية الواضحة والمقنعة لمتجر إلكتروني جزائري. صِف المنتج بناءً على ما تراه فعلاً في الصورة بدقة وأمانة.',
        input: [
          { type: 'image', mime_type: mimeType, data: base64Data },
          {
            type: 'text',
            text: `حلّل صورة المنتج المرفقة جيداً.${productName ? ` الاسم الحالي: "${productName}".` : ''} الفئة: "${category}".\nاكتب:\n1. suggestedName: اسم منتج تجاري قصير وجذاب بالعربية أو اسم الطراز الظاهر.\n2. description: وصف منتج احترافي ومقنع بالعربية (من 3 إلى 4 أسطر) يبرز الشكل والمميزات والفوائد الظاهرة في الصورة.`
          }
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              suggestedName: { type: 'string', description: 'Short catchy product name in Arabic based on the image' },
              description: { type: 'string', description: 'Persuasive Arabic product description (3-4 lines) based on the image' }
            },
            required: ['suggestedName', 'description']
          }
        }
      });

      const parsed = JSON.parse((interaction.output_text || '{}').trim() || '{}');
      res.status(200).json({
        suggestedName: String(parsed.suggestedName || '').trim(),
        description: String(parsed.description || '').trim()
      });
      return;
    }

    if (action === 'generateImageFromText') {
      const { platformUrl, platformAnon } = getPlatformEnv();
      if (!platformUrl || !platformAnon) {
        res.status(500).json({ error: 'إعدادات Supabase ناقصة على الخادم' });
        return;
      }
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      await requireManager(token);

      const productName = String(body.name || '').trim().slice(0, 120);
      const description = String(body.description || '').trim().slice(0, 600);
      const category = String(body.category || 'عام').trim().slice(0, 60);
      if (!productName && !description) {
        res.status(400).json({ error: 'يرجى كتابة اسم المنتج أو وصفه لتوليد الصور' });
        return;
      }

      const ai = getAiClient();
      const promptInt = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        input: `حوّل بيانات هذا المنتج إلى 3 أوصاف تصوير استوديو تجاري احترافي بالإنجليزية (Product name: "${productName || 'Product'}", Category: "${category}", Description: "${description || productName}").\nاجعل كل لقطة بزاوية واضحة وإضاءة استوديو نظيفة بدون نصوص أو علامات مائية.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              imagePrompts: {
                type: 'array',
                items: { type: 'string' },
                description: 'Exactly 3 distinct studio product photography prompts in English'
              }
            },
            required: ['imagePrompts']
          }
        }
      });

      const parsed = JSON.parse((promptInt.output_text || '{}').trim() || '{}');
      const prompts = Array.isArray(parsed.imagePrompts) && parsed.imagePrompts.length > 0
        ? parsed.imagePrompts.slice(0, 3)
        : [`Studio commercial e-commerce product photography of ${productName || description}, clean neutral background, sharp lighting`];

      const images = [];
      let lastImgErr = '';
      for (const p of prompts) {
        try {
          const imgResp = await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite-image',
            contents: `High-resolution studio commercial product photo, no text, no watermark: ${String(p).slice(0, 400)}`
          });
          const parts = imgResp?.candidates?.[0]?.content?.parts || [];
          const inline = parts.find((part) => part?.inlineData?.data);
          if (inline?.inlineData?.data) {
            const mime = inline.inlineData.mimeType || 'image/png';
            images.push(`data:${mime};base64,${inline.inlineData.data}`);
          }
        } catch (imgErr) {
          lastImgErr = imgErr?.message || String(imgErr || '');
          console.warn('AI generateImageFromText step skipped:', lastImgErr);
          break;
        }
      }

      if (images.length === 0) {
        const needsBilling = /billing|paid|quota|RESOURCE_EXHAUSTED|PERMISSION_DENIED|403|429/i.test(lastImgErr);
        res.status(needsBilling ? 402 : 502).json({
          error: needsBilling
            ? 'توليد الصور بالذكاء الاصطناعي يتطلب حساب Google مفعل عليه الدفع؛ يمكنك رفع الصور يدوياً، بينما توليد الوصف وصفحة الهبوط وتحليل الصور تعمل مجاناً.'
            : 'تعذر توليد صورة للمنتج حالياً، حاول تعديل الاسم أو الوصف ثم أعد المحاولة'
        });
        return;
      }

      res.status(200).json({ images });
      return;
    }

    res.status(400).json({ error: 'إجراء غير معروف' });
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : 'تعذر تنفيذ الطلب';
    const isInvalidKey = rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('API key not valid');
    res.status(error.statusCode || (isInvalidKey ? 503 : 500)).json({
      error: isInvalidKey
        ? 'مفتاح الذكاء الاصطناعي على الخادم غير صالح أو غير مفعّل (GEMINI_API_KEY).'
        : rawMsg,
      ...(error && error.code ? { code: error.code } : {})
    });
  }
}
