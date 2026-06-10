import Razorpay from 'razorpay';

let _rzp: Razorpay | null = null;
export function getRazorpay(): Razorpay {
  if (!_rzp) {
    _rzp = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID ?? 'rzp_unset',
      key_secret: process.env.RAZORPAY_KEY_SECRET ?? 'unset',
    });
  }
  return _rzp;
}
