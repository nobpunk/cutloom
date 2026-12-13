export function parsePlan(text, size) {
  const plan = JSON.parse(
    text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""),
  );
  if (
    !Array.isArray(plan.order) ||
    !plan.order.length ||
    plan.order.length > size ||
    new Set(plan.order).size !== plan.order.length ||
    !plan.order.every((i) => Number.isInteger(i) && i >= 0 && i < size)
  )
    throw Error("Urutan dari model tidak valid.");
  return plan.order;
}
export async function direct({ images, prompt }, env = process.env) {
  if (
    !Array.isArray(images) ||
    images.length < 1 ||
    images.length > 24 ||
    images.some(
      (x) =>
        typeof x !== "string" ||
        x.length > 100000 ||
        !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x),
    ) ||
    typeof prompt !== "string" ||
    !prompt.trim() ||
    prompt.length > 500
  )
    throw Error("Input vision tidak valid.");
  const content = [
    {
      type: "text",
      text:
        'Choose and arrange these numbered shots for a montage. Return only JSON {"order":[0,2,1]} with unique zero-based indexes. Omit irrelevant shots. Follow this editorial brief: ' +
        prompt,
    },
  ];
  images.forEach((url, i) =>
    content.push(
      { type: "text", text: "Shot " + i },
      { type: "image_url", image_url: { url } },
    ),
  );
  const response = await fetch(env.VISION_URL, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(120000),
    headers: {
      "Content-Type": "application/json",
      ...(env.VISION_KEY ? { Authorization: "Bearer " + env.VISION_KEY } : {}),
    },
    body: JSON.stringify({
      model: env.VISION_MODEL,
      messages: [{ role: "user", content }],
    }),
  });
  if (!response.ok) throw Error("Vision HTTP " + response.status);
  const body = await response.json();
  return parsePlan(body.choices[0].message.content, images.length);
}
