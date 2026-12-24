/* تجربة الرابط الأساسي أولًا، والاحتياطي فقط عند فشل الاتصال أو 5xx.
   لا إعادة عند 4xx أو الإلغاء، ولا إعادة بعد نجاح — حتى لا تتكرر عملية
   ناجحة أو تُخصم Credits مرتين. مفتاح Idempotency نفسه يرافق المحاولتين. */
export async function fetchWithFallback(fetchImpl, bases, path, init = {}) {
  let lastNetworkError = null;
  for (let index = 0; index < bases.length; index += 1) {
    const isLast = index === bases.length - 1;
    let response;
    try {
      response = await fetchImpl(`${bases[index]}${path}`, init);
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      lastNetworkError = error;
      if (isLast) throw error;
      continue;
    }
    if (response.status < 500 || isLast) return response;
    /* 5xx من الأساسي: حرّر الجسم ثم جرّب الاحتياطي بنفس الطلب والمفتاح */
    try {
      await response.body?.cancel();
    } catch {
      /* تجاهل */
    }
  }
  throw lastNetworkError || new Error('No API base configured.');
}
