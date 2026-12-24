/** Lỗi có câu chữ dành cho người dùng; mọi lỗi khác chỉ hiện thông báo chung. */
export class UserError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = 'UserError';
  }
}
