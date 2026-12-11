import { BadRequestException } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

export interface FieldValidationDetail {
  field?: string;
  code: string;
}

export class RequestValidationException extends BadRequestException {
  constructor(readonly fields: FieldValidationDetail[]) {
    super('Request validation failed.');
  }
}

function collectFieldErrors(
  errors: ValidationError[],
  parentPath = '',
): FieldValidationDetail[] {
  const fields: FieldValidationDetail[] = [];

  for (const error of errors) {
    const path = [parentPath, error.property].filter(Boolean).join('.');
    const constraints = error.constraints ?? {};

    if ('whitelistValidation' in constraints) {
      fields.push({ code: 'unknown_field' });
    }

    for (const code of Object.keys(constraints)) {
      if (code !== 'whitelistValidation') {
        fields.push({ ...(path ? { field: path } : {}), code });
      }
    }

    fields.push(...collectFieldErrors(error.children ?? [], path));
  }

  return fields;
}

export function createValidationException(
  errors: ValidationError[],
): RequestValidationException {
  return new RequestValidationException(collectFieldErrors(errors));
}
