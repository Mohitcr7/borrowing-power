import { BadRequestException, StandardSchemaValidationPipe } from '@nestjs/common';

/** What the API sends with a 400, so a form can put each message beside its field. */
export interface ValidationError {
  message: string;
  /** Keyed by the last part of the path: `inputs.dependants` becomes `dependants`. */
  fieldErrors: Record<string, string>;
}

/** Checks every `@Body({ schema })` against its Zod schema. */
export const validationPipe = () =>
  new StandardSchemaValidationPipe({
    exceptionFactory: (issues) => {
      const fieldErrors: Record<string, string> = {};
      for (const issue of issues) {
        const last = issue.path?.at(-1);
        const field = String(typeof last === 'object' ? last.key : (last ?? 'body'));
        fieldErrors[field] ??= issue.message;
      }
      const error: ValidationError = { message: 'Some details need fixing.', fieldErrors };
      return new BadRequestException(error);
    },
  });
