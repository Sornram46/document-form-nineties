export const employeeFields = {
  fullName: { label: 'ชื่อ - นามสกุล', max: 150, required: true },
  nickname: { label: 'ชื่อเล่น', max: 80, required: true },
  phone: { label: 'เบอร์โทร', max: 30, phone: true, required: true },
  area: { label: 'พื้นที่', max: 120, required: true },
  areaContact: { label: 'Area', max: 150, required: true },
  areaPhone: { label: 'เบอร์โทร Area', max: 30, phone: true, required: true },
  branch: { label: 'สาขา', max: 150, required: true },
  storefrontAddress: { label: 'ที่อยู่หน้าร้าน', max: 500, multiline: true, required: true },
};

export function validateEmployee(input) {
  const employee = {};
  const errors = {};

  for (const name of Object.keys(employeeFields)) {
    const raw = Object.hasOwn(input, name) ? input[name] : '';
    const { value, error } = validateField(name, raw);
    if (error) errors[name] = error;
    employee[name] = value;
  }

  return { employee, errors };
}

export function validateField(name, raw) {
  const field = employeeFields[name];
  if (typeof raw !== 'string') {
    return { error: `กรุณากรอก${field.label}เป็นข้อความ` };
  }

  let value = raw.replace(/\r\n?/g, '\n').trim();
  if (field.phone) {
    value = value.replace(/[๐-๙]/g, (digit) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(digit)));
  }

  const singleLine = field.multiline ? value.replaceAll('\n', '') : value;
  if (field.required && !value) return { error: `กรุณากรอก${field.label}` };
  if (value.length > field.max) return { error: `กรอกได้สูงสุด ${field.max} ตัวอักษร` };
  if (/[\u0000-\u001f\u007f]/.test(singleLine)) return { error: `กรุณาตรวจสอบ${field.label}` };
  if (field.phone && value && !isPhoneNumber(value)) {
    return { error: 'กรุณากรอกเบอร์โทรให้ถูกต้อง เช่น 081 234 5678' };
  }

  return { value };
}

function isPhoneNumber(value) {
  const digits = value.replace(/\D/g, '');
  const format = /^(?:\+\d|\d|\(\d+\))(?:(?: *- *| +)?(?:\d|\(\d+\)))*$/;
  return digits.length >= 8 && digits.length <= 15 && format.test(value);
}
