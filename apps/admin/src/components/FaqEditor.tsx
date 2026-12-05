'use client';

import type { FaqGroup } from '@la-porta/domain';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { saveFaqAction } from '@/app/actions';

import {
  bilingualProblem,
  Button,
  Card,
  EMPTY_TEXT,
  LocalizedFields,
  Notice,
  problemsResult,
  toOptional,
  useAction,
} from './ui';

interface ItemDraft {
  id: string;
  question: { ar: string; en: string };
  answer: { ar: string; en: string };
}
interface GroupDraft {
  id: string;
  title: { ar: string; en: string };
  items: ItemDraft[];
}

/** New records get a random id: ids are internal and never shown on the site. */
const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

export function FaqEditor({ faq }: { faq: FaqGroup[] }) {
  const router = useRouter();
  const [groups, setGroups] = useState<GroupDraft[]>(
    faq.map((g) => ({
      ...g,
      items: g.items.map((i) => ({ ...i, answer: i.answer ?? EMPTY_TEXT })),
    })),
  );
  const { pending, result, run, setResult } = useAction();

  const updateGroup = (gi: number, change: Partial<GroupDraft>) =>
    setGroups((list) => list.map((g, i) => (i === gi ? { ...g, ...change } : g)));
  const updateItem = (gi: number, ii: number, change: Partial<ItemDraft>) =>
    updateGroup(gi, {
      items: groups[gi]!.items.map((item, i) => (i === ii ? { ...item, ...change } : item)),
    });
  const move = <T,>(list: T[], from: number, to: number) => {
    if (to < 0 || to >= list.length) return list;
    const copy = [...list];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item!);
    return copy;
  };

  const save = () => {
    const problem = problemsResult(
      groups.flatMap((g, gi) => [
        bilingualProblem(`المجموعة ${gi + 1}: العنوان`, g.title),
        ...g.items.flatMap((item, ii) => [
          bilingualProblem(`المجموعة ${gi + 1}: السؤال ${ii + 1}`, item.question),
          bilingualProblem(`المجموعة ${gi + 1}: جواب السؤال ${ii + 1}`, item.answer, true),
        ]),
        g.items.length === 0 ? `المجموعة ${gi + 1}: لازم يكون فيها سؤال واحد على الأقل.` : null,
      ]),
    );
    if (problem) {
      setResult(problem);
      return;
    }
    const record: FaqGroup[] = groups.map((g) => ({
      id: g.id,
      title: g.title,
      items: g.items.map((i) => ({ id: i.id, question: i.question, answer: toOptional(i.answer) })),
    }));
    run(
      () => saveFaqAction(record),
      () => router.refresh(),
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group, gi) => (
        <Card
          key={group.id}
          title={group.title.ar || 'مجموعة جديدة'}
          actions={
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setGroups((l) => move(l, gi, gi - 1))}>
                ↑
              </Button>
              <Button variant="secondary" onClick={() => setGroups((l) => move(l, gi, gi + 1))}>
                ↓
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (confirm('حذف المجموعة مع كل أسئلتها؟')) {
                    setGroups((l) => l.filter((_, i) => i !== gi));
                  }
                }}
              >
                حذف المجموعة
              </Button>
            </div>
          }
        >
          <LocalizedFields
            label="عنوان المجموعة"
            value={group.title}
            onChange={(title) => updateGroup(gi, { title })}
          />
          {group.items.map((item, ii) => (
            <fieldset
              key={item.id}
              className="flex flex-col gap-3 rounded-field border border-line p-3"
            >
              <legend className="px-1 text-xs text-muted">سؤال {ii + 1}</legend>
              <LocalizedFields
                label="السؤال"
                value={item.question}
                onChange={(question) => updateItem(gi, ii, { question })}
              />
              <LocalizedFields
                label="الجواب"
                value={item.answer}
                onChange={(answer) => updateItem(gi, ii, { answer })}
                multiline
                optional
              />
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={() => updateGroup(gi, { items: move(group.items, ii, ii - 1) })}
                >
                  ↑
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => updateGroup(gi, { items: move(group.items, ii, ii + 1) })}
                >
                  ↓
                </Button>
                <Button
                  variant="danger"
                  onClick={() => updateGroup(gi, { items: group.items.filter((_, i) => i !== ii) })}
                >
                  حذف السؤال
                </Button>
              </div>
            </fieldset>
          ))}
          <div>
            <Button
              variant="secondary"
              onClick={() =>
                updateGroup(gi, {
                  items: [
                    ...group.items,
                    { id: newId('q'), question: EMPTY_TEXT, answer: EMPTY_TEXT },
                  ],
                })
              }
            >
              + سؤال
            </Button>
          </div>
        </Card>
      ))}
      <div>
        <Button
          variant="secondary"
          onClick={() =>
            setGroups((l) => [
              ...l,
              {
                id: newId('group'),
                title: EMPTY_TEXT,
                items: [{ id: newId('q'), question: EMPTY_TEXT, answer: EMPTY_TEXT }],
              },
            ])
          }
        >
          + مجموعة أسئلة
        </Button>
      </div>
      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-line bg-cream py-3">
        <Notice result={result} />
        <div>
          <Button onClick={save} disabled={pending}>
            {pending ? 'عم يحفظ…' : 'حفظ الأسئلة'}
          </Button>
        </div>
      </div>
    </div>
  );
}
