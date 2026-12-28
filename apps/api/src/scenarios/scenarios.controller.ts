import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { type SaveScenario, saveScenarioSchema } from './scenario.schema.js';
import { ScenariosService } from './scenarios.service.js';

@Controller('scenarios')
export class ScenariosController {
  constructor(private readonly scenarios: ScenariosService) {}

  @Get()
  list() {
    return this.scenarios.list();
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.scenarios.get(id);
  }

  @Post()
  create(@Body({ schema: saveScenarioSchema }) scenario: SaveScenario) {
    return this.scenarios.create(scenario);
  }

  @Put(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: saveScenarioSchema }) scenario: SaveScenario,
  ) {
    return this.scenarios.update(id, scenario);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.scenarios.remove(id);
  }
}
