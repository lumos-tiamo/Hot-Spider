import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { PrismaModule } from './prisma/prisma.module';
import { GatewayModule } from './gateway/gateway.module';
import { ServicesModule } from './services/services.module';
import { KeywordsModule } from './keywords/keywords.module';
import { HotspotsModule } from './hotspots/hotspots.module';
import { NotificationsModule } from './notifications/notifications.module';
import { SettingsModule } from './settings/settings.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { CuratedModule } from './curated/curated.module';
import { DigestModule } from './digest/digest.module';
import { ChatModule } from './chat/chat.module';
import { AgentModule } from './agent/agent.module';
import { EntitiesModule } from './entities/entities.module';
import { MediaModule } from './media/media.module';
import { MonitoredAccountsModule } from './monitored-accounts/monitored-accounts.module';
import { McpModule } from './mcp/mcp.module';
import { PlatformRulesModule } from './platform-rules/platform-rules.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    GatewayModule,
    ServicesModule,
    KeywordsModule,
    HotspotsModule,
    NotificationsModule,
    SettingsModule,
    SchedulerModule,
    CuratedModule,
    DigestModule,
    ChatModule,
    AgentModule,
    EntitiesModule,
    MediaModule,
    MonitoredAccountsModule,
    McpModule,
    PlatformRulesModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
