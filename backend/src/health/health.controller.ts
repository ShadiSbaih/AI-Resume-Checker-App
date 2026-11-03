import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

class HealthResponseDto {
  @ApiProperty() status!: string;
  @ApiProperty() uptime!: number;
  @ApiProperty({ enum: ['disconnected', 'connected', 'connecting', 'disconnecting', 'unknown'] }) db!: string;
  @ApiProperty() timestamp!: string;
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  @ApiOkResponse({ type: HealthResponseDto })
  getHealth() {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    return {
      status: 'ok',
      uptime: process.uptime(),
      db: states[this.connection.readyState] || 'unknown',
      timestamp: new Date().toISOString(),
    };
  }
}
