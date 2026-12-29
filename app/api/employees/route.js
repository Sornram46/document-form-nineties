import { saveEmployee } from '../../../lib/employee-store.mjs';
import { validateEmployee } from '../../../lib/employee.mjs';

export const runtime = 'nodejs';

const maxBodyBytes = 16 * 1024;
const localHostPattern = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/;
const submissionIdPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

export async function POST(request) {
  const host = request.headers.get('host');
  const origin = request.headers.get('origin');
  if (!host || !localHostPattern.test(host)) {
    return json(400, { message: 'ที่อยู่ของระบบไม่ถูกต้อง' });
  }
  if (origin !== null && origin !== `http://${host}`) {
    return json(403, { message: 'กรุณาส่งข้อมูลจากหน้าแบบฟอร์ม' });
  }

  const mediaType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (mediaType !== 'application/json') {
    return json(415, { message: 'กรุณาส่งข้อมูลจากหน้าแบบฟอร์ม' });
  }
  if (Number(request.headers.get('content-length')) > maxBodyBytes) return payloadTooLarge();

  let input;
  try {
    let size = 0;
    const chunks = [];
    for await (const chunk of request.body?.values({ preventCancel: true }) ?? []) {
      size += chunk.byteLength;
      if (size > maxBodyBytes) return payloadTooLarge();
      chunks.push(chunk);
    }
    input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return json(400, { message: 'ข้อมูลที่ส่งมาอยู่ในรูปแบบที่ไม่ถูกต้อง' });
  }

  if (!input || typeof input !== 'object' || Array.isArray(input)
    || typeof input.submissionId !== 'string' || !submissionIdPattern.test(input.submissionId)) {
    return json(400, { message: 'กรุณาเปิดหน้าแบบฟอร์มใหม่แล้วลองอีกครั้ง' });
  }

  const { employee, errors } = validateEmployee(input);
  if (Object.keys(errors).length) return json(422, { errors });

  try {
    const { id, status, storage } = await saveEmployee(input.submissionId, employee);
    if (status === 409) {
      return json(409, {
        message: `ข้อมูลก่อนแก้ไขถูกบันทึกแล้วในลำดับที่ ${id} หากต้องการแก้รายการ กรุณาแจ้งผู้ดูแล`,
      });
    }
    return json(status, { id, storage });
  } catch (error) {
    console.error('Employee save failed:', error.code ?? error.name);
    return json(500, { message: 'บันทึกข้อมูลไม่ได้ กรุณาลองอีกครั้ง' });
  }
}

function json(status, data, headers) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function payloadTooLarge() {
  return json(413, { message: 'ข้อมูลมีขนาดเกินที่ระบบรองรับ' }, { Connection: 'close' });
}
