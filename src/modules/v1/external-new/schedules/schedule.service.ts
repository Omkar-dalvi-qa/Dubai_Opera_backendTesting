export class ScheduleService {
  async getHealth() {
    return {
      module: 'schedules',
      status: 'ok',
    };
  }
}
