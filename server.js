const express = require("express");
const path = require("path");

const app = express();
app.use((req, res, next) => {
  const origin = req.headers.origin || "*";
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: "15mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN;

const stylePrompts = {
  pencil: "Create a highly detailed realistic graphite pencil drawing on clean textured white drawing paper. Preserve the exact identity, facial features, pose and composition of the uploaded image. Visible delicate pencil strokes, layered shading, hand-drawn fine lines, professional artist quality.",
  charcoal: "Transform the uploaded image into a beautiful professional charcoal drawing on textured white paper. Preserve identity, facial features, pose and composition. Rich charcoal tones, soft smudging, expressive hand-drawn strokes and realistic shading.",
  watercolor: "Recreate the uploaded image as an elegant hand-painted watercolor artwork on cold-press watercolor paper. Preserve the subject's identity, pose and composition. Delicate pigment washes, natural color blooms and refined artist brushwork.",
  color: "Recreate the uploaded image as a highly detailed traditional colored-pencil illustration on paper. Preserve identity, pose and composition. Visible layered colored-pencil strokes, rich natural colors and professional hand-drawn texture.",
  ink: "Recreate the uploaded image as a sophisticated hand-drawn ink illustration. Preserve identity, pose and composition. Fine ink linework, cross-hatching, varied line weight and clean paper texture.",
  pastel: "Recreate the uploaded image as a beautiful soft pastel artwork on textured art paper. Preserve identity, pose and composition. Gentle blended pigments, expressive hand-worked strokes and rich artistic detail."
};

app.post("/api/draw", async (req, res) => {
  try {
    if (!REPLICATE_API_TOKEN) {
      return res.status(503).json({
        error: "ميزة الذكاء الاصطناعي الحقيقي تحتاج مفتاح Replicate API. أضِفه في متغير REPLICATE_API_TOKEN ثم أعد تشغيل الموقع."
      });
    }
    const { image, style } = req.body || {};
    if (!image || typeof image !== "string" || !image.startsWith("data:image/")) {
      return res.status(400).json({ error: "ارفع صورة صحيحة أولاً." });
    }
    const prompt = stylePrompts[style] || stylePrompts.pencil;

    const create = await fetch("https://api.replicate.com/v1/models/black-forest-labs/flux-kontext-pro/predictions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
        "Prefer": "wait"
      },
      body: JSON.stringify({ input: { prompt, input_image: image, output_format: "png" } })
    });
    const prediction = await create.json();
    if (!create.ok) {
      return res.status(create.status).json({ error: prediction.detail || prediction.title || "تعذر بدء الرسم بالذكاء الاصطناعي." });
    }

    let result = prediction;
    while (result.status !== "succeeded" && result.status !== "failed" && result.status !== "canceled") {
      if (!result.urls || !result.urls.get) break;
      await new Promise(r => setTimeout(r, 1800));
      const poll = await fetch(result.urls.get, {
        headers: { "Authorization": `Bearer ${REPLICATE_API_TOKEN}` }
      });
      result = await poll.json();
      if (!poll.ok) throw new Error("حدث خطأ أثناء متابعة عملية الرسم.");
    }

    if (result.status !== "succeeded") {
      return res.status(502).json({ error: result.error || "لم تكتمل عملية الرسم. حاول مرة أخرى." });
    }
    const output = Array.isArray(result.output) ? result.output[0] : result.output;
    if (!output) return res.status(502).json({ error: "لم تصل صورة النتيجة من خدمة الرسم." });
    res.json({ imageUrl: output });
  } catch (err) {
    res.status(500).json({ error: err.message || "حدث خطأ غير متوقع." });
  }
});

app.listen(PORT, () => console.log(`ELALMY AI DRAW running at http://localhost:${PORT}`));
