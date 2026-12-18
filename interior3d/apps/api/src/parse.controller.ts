import {
  BadGatewayException,
  BadRequestException,
  Controller,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

/** Inoltra il file al worker Python che fa parsing e pulizia topologica. */
@Controller('parse')
export class ParseController {
  private readonly parserUrl = process.env.PARSER_URL ?? 'http://localhost:8001';

  @Post('dxf')
  @UseInterceptors(FileInterceptor('file'))
  async parseDxf(@UploadedFile() file: Express.Multer.File | undefined, @Query('scale') scale?: string) {
    if (!file) throw new BadRequestException('Campo "file" mancante');

    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(file.buffer)]), file.originalname);
    if (scale) form.append('scale_m_per_unit', scale);

    const res = await fetch(`${this.parserUrl}/parse/dxf`, { method: 'POST', body: form });
    if (!res.ok) throw new BadGatewayException(await res.text());
    return res.json();
  }
}
