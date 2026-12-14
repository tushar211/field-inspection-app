const FAST2SMS_ENDPOINT = 'https://www.fast2sms.com/dev/bulkV2';

/**
 * Extract a 10-digit Indian mobile number for Fast2SMS.
 * @param {string} mobile
 * @returns {string}
 */
const toTenDigitIndianNumber = (mobile) => {
  const digits = String(mobile || '').replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
};

/**
 * Send a 6-digit OTP via Fast2SMS bulkV2 API.
 * Supports routes:
 *  - 'dlt': Requires FAST2SMS_SENDER_ID and FAST2SMS_MESSAGE_ID
 *  - 'otp': Fast2SMS OTP route (numeric variables_values)
 *  - 'q':   Quick SMS route (works without DLT when Quick API Access is enabled)
 *
 * @param {string} mobile
 * @param {string} otp
 * @returns {Promise<{ sent: boolean, provider: string, response?: object }>}
 */
exports.sendOtpSms = async (mobile, otp) => {
  const apiKey = process.env.FAST2SMS_API_KEY;
  if (!apiKey) {
    return { sent: false, provider: 'mock' };
  }

  const number = toTenDigitIndianNumber(mobile);
  if (!/^\d{10}$/.test(number)) {
    throw new Error('Invalid 10-digit mobile number for SMS delivery.');
  }

  const senderId = process.env.FAST2SMS_SENDER_ID;
  const messageId = process.env.FAST2SMS_MESSAGE_ID;
  const route = process.env.FAST2SMS_ROUTE || (senderId && messageId ? 'dlt' : 'q');
  const appName = process.env.APP_NAME || 'Nandan FIMS';

  let payload;
  if (route === 'dlt') {
    if (!senderId || !messageId) {
      throw new Error('FAST2SMS_SENDER_ID and FAST2SMS_MESSAGE_ID are required for DLT route.');
    }
    payload = {
      route: 'dlt',
      sender_id: senderId,
      message: messageId,
      variables_values: String(otp),
      numbers: number
    };
  } else if (route === 'otp') {
    payload = {
      route: 'otp',
      variables_values: String(otp),
      numbers: number
    };
  } else {
    payload = {
      route: 'q',
      message: `Your ${appName} verification OTP is ${otp}. Valid for 5 minutes.`,
      numbers: number
    };
  }

  const res = await fetch(FAST2SMS_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.return === false) {
    const details = Array.isArray(data.message) ? data.message.join(', ') : data.message || res.statusText;
    throw new Error(`Fast2SMS delivery failed: ${details}`);
  }

  return { sent: true, provider: 'fast2sms', response: data };
};
