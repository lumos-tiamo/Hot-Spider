import { Module } from '@nestjs/common';
import { McpController } from './mcp.controller';
import { AgentModule } from '../agent/agent.module';
import { HotspotsModule } from '../hotspots/hotspots.module';

@Module({
  imports: [AgentModule, HotspotsModule],
  controllers: [McpController],
})
export class McpModule {}
