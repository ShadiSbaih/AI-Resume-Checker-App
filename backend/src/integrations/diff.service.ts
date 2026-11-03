import { Injectable } from '@nestjs/common';
import { diffLines, diffWordsWithSpace } from 'diff';

export interface DiffPart { value: string; added: boolean; removed: boolean }

@Injectable()
export class DiffService {
  diffText(oldText: string, newText: string, mode: 'words' | 'lines' = 'words'): DiffPart[] {
    const parts = mode === 'lines' ? diffLines(oldText || '', newText || '') : diffWordsWithSpace(oldText || '', newText || '');
    return parts.map((part) => ({ value: part.value, added: !!part.added, removed: !!part.removed }));
  }

  summarize(parts: DiffPart[]) {
    return parts.reduce((result, part) => {
      if (part.added) result.added += part.value.length;
      else if (part.removed) result.removed += part.value.length;
      return result;
    }, { added: 0, removed: 0 });
  }
}
