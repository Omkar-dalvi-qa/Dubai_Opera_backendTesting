export class BookingService {
  async getHealth() {
    return {
      module: 'booking',
      status: 'ok',
    };
  }
}
