import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import {
  addMonths,
  subMonths,
  addWeeks,
  subWeeks,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isSameDay,
  isToday,
  isBefore,
  startOfDay,
  differenceInDays,
  parseISO,
  getDay,
  addDays,
} from "date-fns";
import { cs } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus, X, CalendarDays, CalendarRange, Briefcase, Home, ArrowLeftRight, Pencil, AlertCircle, Repeat, Check, Trash2, Clock, Cake, Shuffle, RefreshCcw } from "lucide-react";
import { useCalendarEvents, type CalendarEvent } from "@/hooks/useCalendarEvents";
import { useBirthdays, getBirthdaysForDate } from "@/hooks/useBirthdays";
import { BirthdayManagerDialog } from "@/components/BirthdayManagerDialog";
import { useShiftOverrides } from "@/hooks/useShiftOverrides";
import { useUndoRedo } from "@/hooks/useUndoRedo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { calendarEventLanes, isMultiDayEvent } from "@/lib/calendarEventLanes";
import { RECURRENCE_LABELS, type Todo } from "@/data/todos";
import { useTodos } from "@/contexts/TodoContext";
import { FEATURES } from "@/config/features";
import ItalySavingsBanner from "@/components/ItalySavingsBanner";
import { RewardsBanner } from "@/components/RewardsBanner";
import StepsCard from "@/components/StepsCard";
import { HourlyTaskRow, NewHourlyTaskButton } from "@/components/HourlyTaskRow";
import { useHourlyTasks } from "@/hooks/useHourlyTasks";
import { useRewards } from "@/hooks/useRewards";
import { useTaskEarnings } from "@/hooks/useTaskEarnings";
import { supabase } from "@/integrations/supabase/client";
import { useAdminMode } from "@/hooks/useAdminMode";
import { useTaskReady } from "@/hooks/useTaskReady";
import { useTaskBonus } from "@/hooks/useTaskBonus";
import { useCustomRewards, useEarnedRewards } from "@/hooks/useCustomRewards";
import { useTaskXp } from "@/hooks/useTaskXp";

import TokensBadge from "@/components/TokensBadge";
import { useTokens } from "@/hooks/useTokens";
import { Gift, Coins } from "lucide-react";
import { toast } from "sonner";
import { TodoEditDialog } from "@/components/TodoEditDialog";
import { TimeRangePicker } from "@/components/TimeRangePicker";


const FAMILY_NAMES = new Set([
  "Tadeáš","Barbora","Sebastian","Luděk","Ludmila","Jitka","Stanislava","Anna","Lenka","Andrea",
  "Aleš","Adéla","Jan","Ema","Ester","Rudolf","Markéta","Damián","Marie","Jiří","Kateřina",
  "Eva","Robin","Radek","Tereza","Martin"
]);

const NAME_DAYS: Record<string, string> = {
  "01-01":"Nový rok","01-02":"Karina","01-03":"Radmila","01-04":"Diana","01-05":"Dalimil",
  "01-06":"Kašpar","01-07":"Vilma","01-08":"Čestmír","01-09":"Vladan","01-10":"Břetislav",
  "01-11":"Bohdana","01-12":"Pravoslav","01-13":"Edita","01-14":"Radovan","01-15":"Alice",
  "01-16":"Ctirad","01-17":"Drahoslav","01-18":"Vladislav","01-19":"Doubravka","01-20":"Ilona",
  "01-21":"Běla","01-22":"Slavomír","01-23":"Zdeněk","01-24":"Milena","01-25":"Miloš",
  "01-26":"Zora","01-27":"Ingrid","01-28":"Otýlie","01-29":"Zdislava","01-30":"Robin","01-31":"Marika",
  "02-01":"Hynek","02-02":"Nela","02-03":"Blažej","02-04":"Jarmila","02-05":"Dobromila",
  "02-06":"Vanda","02-07":"Veronika","02-08":"Milada","02-09":"Apolena","02-10":"Mojmír",
  "02-11":"Božena","02-12":"Slavěna","02-13":"Věnceslav","02-14":"Valentýn","02-15":"Jiřina",
  "02-16":"Ljuba","02-17":"Miloslava","02-18":"Gizela","02-19":"Patrik","02-20":"Oldřich",
  "02-21":"Lenka","02-22":"Petr","02-23":"Svatopluk","02-24":"Matěj","02-25":"Liliana",
  "02-26":"Dorota","02-27":"Alexandr","02-28":"Lumír","02-29":"Horymír",
  "03-01":"Bedřich","03-02":"Anežka","03-03":"Kamil","03-04":"Stela","03-05":"Kazimír",
  "03-06":"Miroslav","03-07":"Tomáš","03-08":"Gabriela","03-09":"Františka","03-10":"Viktorie",
  "03-11":"Anděla","03-12":"Řehoř","03-13":"Růžena","03-14":"Rút","03-15":"Ida",
  "03-16":"Elena","03-17":"Josef","03-18":"Eduard","03-19":"Josef","03-20":"Světlana",
  "03-21":"Radek","03-22":"Leona","03-23":"Ivona","03-24":"Gabriel","03-25":"Marián",
  "03-26":"Emanuel","03-27":"Dita","03-28":"Soňa","03-29":"Taťána","03-30":"Arnošt","03-31":"Kvído",
  "04-01":"Hugo","04-02":"Erika","04-03":"Richard","04-04":"Ivana","04-05":"Miroslava",
  "04-06":"Vendula","04-07":"Heřman","04-08":"Ema","04-09":"Dušan","04-10":"Darja",
  "04-11":"Izabela","04-12":"Julius","04-13":"Aleš","04-14":"Vincenc","04-15":"Anastázie",
  "04-16":"Irena","04-17":"Rudolf","04-18":"Valerie","04-19":"Rostislava","04-20":"Marcela",
  "04-21":"Alexandra","04-22":"Evženie","04-23":"Vojtěch","04-24":"Jiří","04-25":"Marek",
  "04-26":"Oto","04-27":"Jaroslav","04-28":"Vlastislav","04-29":"Robert","04-30":"Blahoslav",
  "05-01":"Svátek práce","05-02":"Zikmund","05-03":"Alexej","05-04":"Květoslav","05-05":"Klaudie",
  "05-06":"Radoslav","05-07":"Stanislav","05-08":"Den vítězství","05-09":"Ctibor","05-10":"Blažena",
  "05-11":"Svatava","05-12":"Pankrác","05-13":"Servác","05-14":"Bonifác","05-15":"Žofie",
  "05-16":"Přemysl","05-17":"Aneta","05-18":"Nataša","05-19":"Ivo","05-20":"Zbyšek",
  "05-21":"Monika","05-22":"Emil","05-23":"Vladimír","05-24":"Jana","05-25":"Viola",
  "05-26":"Filip","05-27":"Valdemar","05-28":"Vilém","05-29":"Maxmilián","05-30":"Ferdinand","05-31":"Kamila",
  "06-01":"Laura","06-02":"Jarmil","06-03":"Tamara","06-04":"Dalibor","06-05":"Dobroslav",
  "06-06":"Norbert","06-07":"Iveta","06-08":"Medard","06-09":"Stanislava","06-10":"Gita",
  "06-11":"Bruno","06-12":"Antonie","06-13":"Antonín","06-14":"Roland","06-15":"Vít",
  "06-16":"Zbyněk","06-17":"Adolf","06-18":"Milan","06-19":"Leoš","06-20":"Květa",
  "06-21":"Alois","06-22":"Pavla","06-23":"Zdeňka","06-24":"Jan","06-25":"Ivan",
  "06-26":"Adriana","06-27":"Ladislav","06-28":"Lubomír","06-29":"Petr a Pavel","06-30":"Šárka",
  "07-01":"Jaroslava","07-02":"Patricie","07-03":"Radomír","07-04":"Prokop","07-05":"Cyril a Metoděj",
  "07-06":"Jan Hus","07-07":"Bohuslava","07-08":"Nora","07-09":"Drahoslava","07-10":"Libuše",
  "07-11":"Olga","07-12":"Bořek","07-13":"Markéta","07-14":"Karolína","07-15":"Jindřich",
  "07-16":"Luboš","07-17":"Martina","07-18":"Drahomíra","07-19":"Čeněk","07-20":"Ilja",
  "07-21":"Vítězslav","07-22":"Magdaléna","07-23":"Libor","07-24":"Kristýna","07-25":"Jakub",
  "07-26":"Anna","07-27":"Věroslav","07-28":"Viktor","07-29":"Marta","07-30":"Bořivoj","07-31":"Ignác",
  "08-01":"Oskar","08-02":"Gustav","08-03":"Miluše","08-04":"Dominik","08-05":"Kristián",
  "08-06":"Oldřiška","08-07":"Lada","08-08":"Soběslav","08-09":"Roman","08-10":"Vavřinec",
  "08-11":"Zuzana","08-12":"Klára","08-13":"Alžběta","08-14":"Arnošt","08-15":"Hana",
  "08-16":"Jáchym","08-17":"Petra","08-18":"Helena","08-19":"Ludvík","08-20":"Bernard",
  "08-21":"Johana","08-22":"Bohuslav","08-23":"Sandra","08-24":"Bartoloměj","08-25":"Radim",
  "08-26":"Luděk","08-27":"Otakar","08-28":"Augustýn","08-29":"Ola","08-30":"Vladěna","08-31":"Pavlína",
  "09-01":"Linda","09-02":"Adéla","09-03":"Bronislav","09-04":"Jindřiška","09-05":"Boris",
  "09-06":"Boleslav","09-07":"Regína","09-08":"Mariana","09-09":"Daniela","09-10":"Irma",
  "09-11":"Denisa","09-12":"Marie","09-13":"Lubor","09-14":"Radka","09-15":"Jolana",
  "09-16":"Ludmila","09-17":"Naděžda","09-18":"Kryštof","09-19":"Zita","09-20":"Oleg",
  "09-21":"Matouš","09-22":"Darina","09-23":"Bořislav","09-24":"Jaromír","09-25":"Zlata",
  "09-26":"Andrea","09-27":"Jonáš","09-28":"Václav","09-29":"Michal","09-30":"Jeroným",
  "10-01":"Igor","10-02":"Olivie","10-03":"Bohumil","10-04":"František","10-05":"Eliška",
  "10-06":"Hanuš","10-07":"Justýna","10-08":"Věra","10-09":"Štefan","10-10":"Marina",
  "10-11":"Andrej","10-12":"Marcel","10-13":"Renáta","10-14":"Agáta","10-15":"Tereza",
  "10-16":"Havel","10-17":"Hedvika","10-18":"Lukáš","10-19":"Michaela","10-20":"Vendelín",
  "10-21":"Brigita","10-22":"Sabina","10-23":"Teodor","10-24":"Nina","10-25":"Beáta",
  "10-26":"Erik","10-27":"Šarlota","10-28":"Den vzniku ČSR","10-29":"Silvie","10-30":"Tadeáš","10-31":"Štěpánka",
  "11-01":"Felix","11-02":"Dušičky","11-03":"Hubert","11-04":"Karel","11-05":"Miriam",
  "11-06":"Liběna","11-07":"Saskie","11-08":"Bohumír","11-09":"Bohdan","11-10":"Evžen",
  "11-11":"Martin","11-12":"Benedikt","11-13":"Tibor","11-14":"Sáva","11-15":"Leopold",
  "11-16":"Otmar","11-17":"Den boje za svobodu","11-18":"Romana","11-19":"Alžběta","11-20":"Nikola",
  "11-21":"Albert","11-22":"Cecílie","11-23":"Klement","11-24":"Emílie","11-25":"Kateřina",
  "11-26":"Artur","11-27":"Xenie","11-28":"René","11-29":"Zina","11-30":"Ondřej",
  "12-01":"Iva","12-02":"Blanka","12-03":"Františka","12-04":"Barbora","12-05":"Jitka",
  "12-06":"Mikuláš","12-07":"Ambróž","12-08":"Květoslava","12-09":"Dagmar","12-10":"Julie",
  "12-11":"Dana","12-12":"Simona","12-13":"Lucie","12-14":"Lýdie","12-15":"Radana",
  "12-16":"Albína","12-17":"Daniel","12-18":"Miloslav","12-19":"Ester","12-20":"Dagmar",
  "12-21":"Natálie","12-22":"Šimon","12-23":"Vlasta","12-24":"Štědrý den","12-25":"1. svátek vánoční",
  "12-26":"2. svátek vánoční","12-27":"Žaneta","12-28":"Bohumila","12-29":"Judita","12-30":"David","12-31":"Silvestr",
};


type ViewMode = "month" | "week";

// CalendarEvent type imported from hook

const EVENT_COLORS = [
  { label: "Fialová", value: "bg-primary/20 text-primary border-primary/30", swatch: "bg-primary" },
  { label: "Červená", value: "bg-destructive/20 text-destructive border-destructive/30", swatch: "bg-destructive" },
  { label: "Zelená", value: "bg-success/20 text-success border-success/30", swatch: "bg-success" },
  { label: "Žlutá", value: "bg-yellow-500/20 text-yellow-700 border-yellow-500/30", swatch: "bg-yellow-500" },
  { label: "Modrá", value: "bg-blue-500/20 text-blue-700 border-blue-500/30", swatch: "bg-blue-500" },
];

// Helpers for custom hex colors stored directly as "#RRGGBB"
const isHexColor = (v: string) => typeof v === "string" && v.startsWith("#");
const hexEventStyle = (hex: string): React.CSSProperties => ({
  backgroundColor: `${hex}33`,
  color: hex,
  borderColor: `${hex}66`,
});

const WEEKDAYS = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];

const BIRTHDAY_DATES = new Set(["04-16", "05-15", "11-06"]);
const isBirthday = (date: Date) => BIRTHDAY_DATES.has(format(date, "MM-dd"));
const isAnniversary = (date: Date) => format(date, "dd") === "20";
const BIRTHDAY_NAMES: Record<string, string> = {
  "04-16": "Barča",
  "05-15": "Tadeáš",
  "11-06": "Sebastián",
};
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const NIGHT_HOURS = new Set([0, 1, 2, 3, 4, 5]);
const getHourHeight = (hour: number) => NIGHT_HOURS.has(hour) ? 14 : 36;
const QUARTER = 0.25;
const snapQuarter = (t: number) => Math.round(t / QUARTER) * QUARTER;
const floatToTime = (t: number) => {
  const total = Math.round(t * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};
const timeToFloat = (s: string) => {
  if (!s) return 0;
  const [h, m] = s.split(":").map(Number);
  return (h || 0) + (m || 0) / 60;
};

// Shift definitions
interface Shift {
  person: string;
  location: string;
  startHour: number;
  endHour: number;
  bgClass: string;
  textClass: string;
  borderClass: string;
  icon: "office" | "home";
}

interface DisplayShift extends Shift {
  shiftKey: string;
  dayKey: string;
  sourceDayKey: string;
  sourceIndex: number;
}

// Shift building blocks. Tadeáš = ráno (Kancelář), Barča = odpoledne (Z domu).
const tadeasShift = (startHour: number, endHour: number): Shift => ({
  person: "Tadeáš", location: "Kancelář", startHour, endHour,
  bgClass: "bg-shift-office/35", textClass: "text-shift-office", borderClass: "border-shift-office/60", icon: "office",
});
const barcaShift = (startHour: number, endHour: number): Shift => ({
  person: "Barča", location: "Z domu", startHour, endHour,
  bgClass: "bg-shift-partner/35", textClass: "text-shift-partner", borderClass: "border-shift-partner/60", icon: "home",
});

// Standardní den: Tadeáš 6–14:30, switch break 14:30–15:00, Barča 15–21.
// Čtvrtek + Neděle: Tadeáš 6–13:00, switch break 13:00–13:30, Barča 13:30–21.
// Sobota: Trip Day – bez směn.
const SHIFT_SCHEDULE: Record<number, Shift[]> = {
  1: [tadeasShift(6, 14.5), barcaShift(15, 21)],
  2: [tadeasShift(6, 14.5), barcaShift(15, 21)],
  3: [tadeasShift(6, 14.5), barcaShift(15, 21)],
  4: [tadeasShift(6, 13),   barcaShift(13.5, 21)],
  5: [tadeasShift(6, 14.5), barcaShift(15, 21)],
  7: [tadeasShift(6, 13),   barcaShift(13.5, 21)],
};

// Switch break interval pro daný ISO den (1=Po..7=Ne). Null = bez breaku.
const getSwitchBreakForIsoDay = (isoDay: number): { start: number; end: number } | null => {
  if (isoDay === 4 || isoDay === 7) return { start: 13, end: 13.5 };
  if (isoDay === 6) return null;
  if (isoDay >= 1 && isoDay <= 5) return { start: 14.5, end: 15 };
  return null;
};

const isoDayOf = (day: Date): number => {
  const dow = getDay(day);
  return dow === 0 ? 7 : dow;
};

const getDefaultShiftsForDay = (day: Date): Shift[] => {
  return SHIFT_SCHEDULE[isoDayOf(day)] || [];
};

// Prohození směn: zachová časy, prohodí osoby (a jejich defaultní lokaci/ikonu).
const swapShifts = (shifts: Shift[]): Shift[] => {
  if (shifts.length !== 2) return shifts;
  const [a, b] = shifts;
  const personSwap = (src: Shift, target: Shift): Shift => {
    const base = src.person === "Tadeáš" ? tadeasShift(target.startHour, target.endHour) : barcaShift(target.startHour, target.endHour);
    return base;
  };
  return [personSwap(b, a), personSwap(a, b)];
};

const Index = () => {
  const { events, setEvents, addEvent: addEventToDb, addRecurringSeries, updateEvent: updateEventInDb, removeEvent: removeEventFromDb, removeSeries } = useCalendarEvents();
  const { todos, toggleTodo, loading: todosLoading } = useTodos();
  const { tasks: hourlyTasks, loading: hourlyLoading } = useHourlyTasks();
  const { getTaskBonus, setTaskBonus, config: rewardsConfig } = useRewards();
  const { addEarning, removeEarning } = useTaskEarnings();
  const isAdmin = useAdminMode();
  const { isReady } = useTaskReady();
  const { getBonusAmount, hasBonus } = useTaskBonus();
  const { getRewardsForTodo } = useCustomRewards();
  const { getXpFor } = useTaskXp();
  const { birthdays, addBirthday, updateBirthday, removeBirthday } = useBirthdays();
  const [birthdayManagerOpen, setBirthdayManagerOpen] = useState(false);
  const { grant: grantReward, revokeForTodo } = useEarnedRewards();
  const { pushAction } = useUndoRedo();
  const toggleTodoRef = useRef(toggleTodo);
  useEffect(() => { toggleTodoRef.current = toggleTodo; }, [toggleTodo]);
  const handleToggleTodo = async (id: string) => {
    const todo = todos.find(t => t.id === id);
    if (!todo) return;
    if (!isAdmin && !todo.completed && todo.person === 'Barča' && todo.category === 'work' && !isReady(id)) {
      toast.error("Tvůj boss úkol ještě neschválil.", {
        position: "top-center",
        duration: 4000,
        className: "!bg-destructive !text-destructive-foreground !border-destructive !text-lg !font-semibold !py-5 !px-6 !shadow-2xl",
      });
      return;
    }

    // Block completing if previous story in series is not done
    if (!todo.completed) {
      const { getBlockingPrevStory } = await import("@/lib/storyBlock");
      const blocker = getBlockingPrevStory(todo, todos);
      if (blocker) {
        toast.error("Musíš nejdříve odevzdat předchozí příběh", {
          position: "top-center",
          duration: 4000,
          className: "!bg-destructive !text-destructive-foreground !border-destructive !text-lg !font-semibold !py-5 !px-6 !shadow-2xl",
        });
        return;
      }
    }


    const isBarCaWork = todo.person === 'Barča' && todo.category === 'work';
    const hasAmount = todo.amount && todo.amount > 0;
    const wasCompleted = todo.completed;
    const completing = !wasCompleted;

    // Auto-determine bonus from deadline (always recompute on completion so že
    // pozdě odevzdaný úkol dostane správné %, i když byl předem nastaven on 'on_time')
    let bonus = getTaskBonus(id);
    if (completing && isBarCaWork && hasAmount) {
      const today = startOfDay(new Date());
      const deadline = todo.deadline ? startOfDay(todo.deadline) : today;
      const daysLate = differenceInDays(today, deadline);
      bonus = daysLate > 7 ? 'missed' : daysLate > 0 ? 'late' : 'on_time';
      await setTaskBonus(id, bonus);
    }

    await toggleTodo(id);

    const bonusPercent =
      bonus === 'on_time' ? rewardsConfig.bonusPerTask :
      bonus === 'late' ? rewardsConfig.bonusLate : 0;
    const bonusAmt = getBonusAmount(id);
    let createdEarningId: string | null = null;
    let createdBonusEarningId: string | null = null;
    let archiveMonth: string | null = null;
    let archiveCreatedIds: string[] = [];
    const currentMonthStr = new Date().toISOString().slice(0, 7);
    const targetArchiveMonth = todo.storyMonth && todo.storyMonth < currentMonthStr ? todo.storyMonth : null;

    const recordTaskEarnings = async () => {
      if (targetArchiveMonth) {
        const { addEarningsToArchivedMonth } = await import('@/hooks/useMonthlyArchive');
        const items: any[] = [{
          todo_id: id,
          todo_text: todo.text,
          amount: todo.amount!,
          bonus_type: bonus === 'pending' ? null : bonus,
          bonus_percent: bonusPercent,
          deadline: todo.deadline ? format(todo.deadline, "yyyy-MM-dd") : null,
        }];
        if (bonusAmt > 0) {
          items.push({
            todo_id: `${id}__bonus`,
            todo_text: `🎁 Bonus: ${todo.text}`,
            amount: bonusAmt,
            bonus_type: 'bonus',
            bonus_percent: null,
            deadline: null,
          });
        }
        const ids = await addEarningsToArchivedMonth(targetArchiveMonth, items);
        if (ids && ids.length > 0) {
          archiveMonth = targetArchiveMonth;
          archiveCreatedIds = ids;
          toast.success(`💰 Připsáno do měsíce ${targetArchiveMonth}`, { position: 'top-center', duration: 3000 });
        }
        return;
      }
      const earning = await addEarning({
        todo_id: id,
        todo_text: todo.text,
        amount: todo.amount!,
        bonus_type: bonus === 'pending' ? null : bonus,
        bonus_percent: bonusPercent,
        deadline: todo.deadline ? format(todo.deadline, "yyyy-MM-dd") : null,
        completed_at: new Date().toISOString(),
      });
      if (earning) createdEarningId = earning.id;

      if (bonusAmt > 0) {
        const bonusEarning = await addEarning({
          todo_id: `${id}__bonus`,
          todo_text: `🎁 Bonus: ${todo.text}`,
          amount: bonusAmt,
          bonus_type: 'bonus',
          bonus_percent: null,
          deadline: null,
          completed_at: new Date().toISOString(),
        });
        if (bonusEarning) createdBonusEarningId = bonusEarning.id;
      }
    };
    if (completing && isBarCaWork && hasAmount) {
      await recordTaskEarnings();
    }


    const customRewards = todo.person === 'Barča' ? getRewardsForTodo(id) : [];
    const isRecurring = todo.recurrence !== 'none';
    const grantable = customRewards.filter(r => !isRecurring || r.repeat_on_recurring);

    const grantCustomRewards = async () => {
      if (grantable.length === 0) return;
      await revokeForTodo(id);
      for (const r of grantable) {
        try {
          await grantReward({
            source_reward_id: r.id,
            todo_id: id,
            todo_text: todo.text,
            label: r.label,
          });
        } catch (e) {
          console.error('Failed to grant reward', e);
        }
      }
    };

    // Grant custom rewards (poukázky) for any completed Barča task
    if (completing && todo.person === 'Barča') {
      await grantCustomRewards();
      if (grantable.length > 0) {
        toast.success(`🎁 Získala jsi ${grantable.length} ${grantable.length === 1 ? 'poukázku' : grantable.length < 5 ? 'poukázky' : 'poukázek'}!`, {
          position: "top-center",
          duration: 3500,
        });
      }
    }

    pushAction({
      undo: async () => {
        await toggleTodoRef.current(id);
        if (createdEarningId) {
          await removeEarning(createdEarningId);
          createdEarningId = null;
        }
        if (createdBonusEarningId) {
          await removeEarning(createdBonusEarningId);
          createdBonusEarningId = null;
        }
        if (archiveMonth && archiveCreatedIds.length > 0) {
          const { removeEarningsFromArchivedMonth } = await import('@/hooks/useMonthlyArchive');
          await removeEarningsFromArchivedMonth(archiveMonth, archiveCreatedIds);
          archiveCreatedIds = [];
        }
        if (completing && todo.person === 'Barča') await revokeForTodo(id);
      },
      redo: async () => {
        await toggleTodoRef.current(id);
        if (completing && isBarCaWork && hasAmount) await recordTaskEarnings();
        if (completing && todo.person === 'Barča') await grantCustomRewards();
      },
    });

  };
  const [viewMode, setViewMode] = useState<ViewMode>("week");
  
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [currentWeekStart, setCurrentWeekStart] = useState(
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventHour, setNewEventHour] = useState<number>(9);
  const [newEventEndHour, setNewEventEndHour] = useState<number>(10);
  const [newEventColor, setNewEventColor] = useState(EVENT_COLORS[0].value);
  const [newEventAllDay, setNewEventAllDay] = useState(false);
  const [newEventDate, setNewEventDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));
  const [newEventRecurrence, setNewEventRecurrence] = useState<"none" | "daily" | "weekly" | "biweekly" | "monthly">("none");
  const [newEventRecurrenceEnd, setNewEventRecurrenceEnd] = useState<string>(format(addMonths(new Date(), 3), "yyyy-MM-dd"));
  const [newEventEndDate, setNewEventEndDate] = useState<string>("");
  const [showNewEventDialog, setShowNewEventDialog] = useState(false);
  const [anniversaryDismissed, setAnniversaryDismissed] = useState(false);
  const [now, setNow] = useState(new Date());
  const isAnniversaryDay = new Date().getDate() === 20;
  const {
    swappedDays, locationOverrides, shiftTimeOverrides, shiftDayOverrides, hiddenShifts,
    switchBreakOverrides, hiddenSwitchBreaks,
    toggleSwapDay, toggleLocation, setShiftTime, setShiftDay,
    setShiftTimeOverrides, setShiftDayOverrides, saveDragResult, deleteShiftOverrides,
    hideShift, unhideShift,
    setSwitchBreak, updateSwitchBreakLocal, hideSwitchBreak, restoreSwitchBreak,
  } = useShiftOverrides();
  const [selectedSwitchBreak, setSelectedSwitchBreak] = useState<string | null>(null);
  

  // Edit event dialog
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editHour, setEditHour] = useState(9);
  const [editEndHour, setEditEndHour] = useState(10);
  const [editColor, setEditColor] = useState(EVENT_COLORS[0].value);
  const [editEndDate, setEditEndDate] = useState<string>("");

  // Edit shift dialog
  const [editingShift, setEditingShift] = useState<DisplayShift | null>(null);
  const [editShiftStart, setEditShiftStart] = useState(7);
  const [editShiftEnd, setEditShiftEnd] = useState(14);

  // Drag state
  const DRAG_THRESHOLD = 5; // px before drag starts
  const wasDragging = useRef(false);
  const dragStartPos = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{
    type: "event" | "shift";
    id: string;
    mode: "resize-top" | "resize-bottom" | "move";
    origHour: number;
    origEndHour: number;
    origDayIdx: number;
    offsetHour: number; // offset from cursor to block start (for natural move)
  } | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  const hourFromY = useCallback((clientY: number) => {
    if (!timelineRef.current) return 0;
    const rect = timelineRef.current.getBoundingClientRect();
    const headerEl = timelineRef.current.querySelector(".sticky") as HTMLElement | null;
    const headerHeight = (headerEl?.offsetHeight ?? 0) + (timelineRef.current.querySelector<HTMLElement>("[data-all-day-band]")?.offsetHeight ?? 0);
    const y = clientY - rect.top + timelineRef.current.scrollTop - headerHeight;
    let acc = 0;
    for (const h of HOURS) {
      const hh = getHourHeight(h);
      if (y < acc + hh) {
        const frac = Math.max(0, Math.min(1, (y - acc) / hh));
        return Math.min(24, h + snapQuarter(frac));
      }
      acc += hh;
    }
    return 24;
  }, []);

  const dayIdxFromX = useCallback((clientX: number) => {
    if (!timelineRef.current) return 0;
    const rect = timelineRef.current.getBoundingClientRect();
    const x = clientX - rect.left - 60;
    const colW = (rect.width - 60) / 7;
    return Math.max(0, Math.min(6, Math.floor(x / colW)));
  }, []);

  const onEventDragStart = useCallback((e: React.MouseEvent, ev: CalendarEvent, mode: "resize-top" | "resize-bottom" | "move", dayIdx: number) => {
    e.preventDefault();
    e.stopPropagation();
    const startH = ev.hour ?? 0;
    const endH = ev.endHour ?? startH + 1;
    const cursorHour = hourFromY(e.clientY);
    const offsetHour = cursorHour - startH;
    wasDragging.current = false;
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    dragRef.current = { type: "event", id: ev.id, mode, origHour: startH, origEndHour: endH, origDayIdx: dayIdx, offsetHour };

    const onMove = (me: MouseEvent) => {
      if (!dragRef.current || dragRef.current.type !== "event") return;
      // Check threshold
      if (!wasDragging.current && dragStartPos.current) {
        const dx = me.clientX - dragStartPos.current.x;
        const dy = me.clientY - dragStartPos.current.y;
        if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
      }
      wasDragging.current = true;
      const newHour = hourFromY(me.clientY);
      const newDayIdx = dayIdxFromX(me.clientX);

      setEvents((prev) =>
        prev.map((e) => {
          if (!dragRef.current || e.id !== dragRef.current.id) return e;
          if (dragRef.current.mode === "resize-bottom") {
            const end = Math.max(newHour, (e.hour ?? 0) + QUARTER);
            return { ...e, endHour: Math.min(end, 24) };
          } else if (dragRef.current.mode === "resize-top") {
            const start = Math.min(newHour, (e.endHour ?? QUARTER) - QUARTER);
            return { ...e, hour: Math.max(start, 0) };
          } else {
            const duration = dragRef.current.origEndHour - dragRef.current.origHour;
            const newStart = Math.max(0, Math.min(newHour - dragRef.current.offsetHour, 24 - duration));
            const wEnd = endOfWeek(currentWeekStart, { weekStartsOn: 1 });
            const wd = eachDayOfInterval({ start: currentWeekStart, end: wEnd });
            const targetDay = wd[newDayIdx];
            return { ...e, hour: newStart, endHour: newStart + duration, date: format(targetDay, "yyyy-MM-dd") };
          }
        })
      );
    };

    const origEventData = { hour: ev.hour, endHour: ev.endHour, date: ev.date };

    const onUp = () => {
      const dragId = dragRef.current?.id;
      const wasDrag = wasDragging.current;
      dragRef.current = null;
      dragStartPos.current = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      // Save updated event to DB after drag + push undo
      if (wasDrag && dragId) {
        setTimeout(() => {
          setEvents((prev) => {
            const evNow = prev.find((e) => e.id === dragId);
            if (evNow) {
              const newData = { hour: evNow.hour, endHour: evNow.endHour, date: evNow.date };
              updateEventInDb(evNow.id, newData);
              pushAction({
                undo: () => {
                  updateEventInDb(dragId, origEventData);
                },
                redo: () => {
                  updateEventInDb(dragId, newData);
                },
              });
            }
            return prev;
          });
        }, 0);
      }
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [hourFromY, dayIdxFromX, currentWeekStart, updateEventInDb, pushAction]);

  const onShiftDragStart = useCallback((e: React.MouseEvent, sourceDayKey: string, shiftIndex: number, shift: Shift, mode: "resize-top" | "resize-bottom" | "move", dayIdx: number) => {
    // Only admin can move/resize Tadeáš's shifts. Time-swap button still works for everyone.
    if (shift.person === "Tadeáš" && !isAdmin) {
      e.preventDefault();
      e.stopPropagation();
      toast.error("Tadeášovy směny může upravovat pouze admin.");
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const id = `${sourceDayKey}:${shiftIndex}`;
    const cursorHour = snapQuarter(hourFromY(e.clientY));
    const offsetHour = cursorHour - shift.startHour;
    wasDragging.current = false;
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    dragRef.current = { type: "shift", id, mode, origHour: shift.startHour, origEndHour: shift.endHour, origDayIdx: dayIdx, offsetHour };

    // Capture original overrides for undo
    const origTimeOverride = shiftTimeOverrides[id] ? { ...shiftTimeOverrides[id] } : null;
    const origDayOverride = shiftDayOverrides[id] ?? null;

    const onMove = (me: MouseEvent) => {
      if (!dragRef.current || dragRef.current.type !== "shift") return;
      if (!wasDragging.current && dragStartPos.current) {
        const dx = me.clientX - dragStartPos.current.x;
        const dy = me.clientY - dragStartPos.current.y;
        if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
      }
      wasDragging.current = true;
      const newHour = snapQuarter(hourFromY(me.clientY));
      const newDayIdx = dayIdxFromX(me.clientX);
      const key = dragRef.current.id;

      if (dragRef.current.mode === "move") {
        const duration = dragRef.current.origEndHour - dragRef.current.origHour;
        const newStart = Math.max(0, Math.min(newHour - dragRef.current.offsetHour, 24 - duration));
        const wEnd = endOfWeek(currentWeekStart, { weekStartsOn: 1 });
        const wd = eachDayOfInterval({ start: currentWeekStart, end: wEnd });
        const targetDayKey = format(wd[newDayIdx], "yyyy-MM-dd");

        setShiftDayOverrides((prev) => {
          if (targetDayKey === sourceDayKey) {
            if (!(key in prev)) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
          }
          return { ...prev, [key]: targetDayKey };
        });

        setShiftTimeOverrides((prev) => ({
          ...prev,
          [key]: { startHour: newStart, endHour: newStart + duration },
        }));
        return;
      }

      setShiftTimeOverrides((prev) => {
        if (!dragRef.current) return prev;
        const existing = prev[key] ?? { startHour: dragRef.current.origHour, endHour: dragRef.current.origEndHour };
        if (dragRef.current.mode === "resize-bottom") {
          const end = Math.max(newHour, existing.startHour + QUARTER);
          return { ...prev, [key]: { ...existing, endHour: Math.min(end, 24) } };
        }

        const start = Math.min(newHour, existing.endHour - QUARTER);
        return { ...prev, [key]: { ...existing, startHour: Math.max(start, 0) } };
      });
    };

    const onUp = () => {
      const dragId = dragRef.current?.id;
      const wasDrag = wasDragging.current;
      dragRef.current = null;
      dragStartPos.current = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      if (wasDrag && dragId) {
        const [srcDay] = dragId.split(":");
        // Read fresh values via setState callback (closure has stale values)
        let capturedTime: { startHour: number; endHour: number } | null = null;
        let capturedDay: string | null = null;
        setShiftTimeOverrides((prev) => {
          capturedTime = prev[dragId] ? { ...prev[dragId] } : null;
          return prev;
        });
        setShiftDayOverrides((prev) => {
          capturedDay = prev[dragId] ?? null;
          return prev;
        });

        // Persist fresh values directly (don't rely on saveDragResult's closure)
        setTimeout(() => {
          if (capturedTime) {
            setShiftTime(dragId, capturedTime.startHour, capturedTime.endHour);
          }
          setShiftDay(dragId, capturedDay);

          pushAction({
            undo: () => {
              if (origTimeOverride) {
                setShiftTime(dragId, origTimeOverride.startHour, origTimeOverride.endHour);
              } else {
                deleteShiftOverrides(dragId);
              }
              setShiftDay(dragId, origDayOverride);
            },
            redo: () => {
              if (capturedTime) {
                setShiftTime(dragId, capturedTime.startHour, capturedTime.endHour);
              }
              setShiftDay(dragId, capturedDay);
            },
          });
        }, 0);
      }
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [hourFromY, dayIdxFromX, currentWeekStart, shiftTimeOverrides, shiftDayOverrides, saveDragResult, setShiftTime, setShiftDay, deleteShiftOverrides, pushAction]);

  // Switch break drag — admin only. Moves separator vertically (within day).
  const onSwitchBreakDragStart = useCallback((e: React.MouseEvent, dateKey: string, brk: { start: number; end: number }) => {
    if (!isAdmin) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedSwitchBreak(dateKey);
    const duration = brk.end - brk.start;
    const cursorHour = snapQuarter(hourFromY(e.clientY));
    const offsetHour = cursorHour - brk.start;
    let didDrag = false;
    const startPos = { x: e.clientX, y: e.clientY };
    const origBrk = { ...brk };
    let latest = { ...brk };

    const onMove = (me: MouseEvent) => {
      if (!didDrag) {
        const dx = me.clientX - startPos.x;
        const dy = me.clientY - startPos.y;
        if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
        didDrag = true;
      }
      const newHour = snapQuarter(hourFromY(me.clientY));
      const newStart = Math.max(0, Math.min(newHour - offsetHour, 24 - duration));
      latest = { start: newStart, end: newStart + duration };
      updateSwitchBreakLocal(dateKey, latest);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      if (didDrag) {
        setSwitchBreak(dateKey, latest.start, latest.end);
        pushAction({
          undo: () => setSwitchBreak(dateKey, origBrk.start, origBrk.end),
          redo: () => setSwitchBreak(dateKey, latest.start, latest.end),
        });
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [isAdmin, hourFromY, updateSwitchBreakLocal, setSwitchBreak, pushAction]);

  // Delete key removes selected separator
  useEffect(() => {
    if (!selectedSwitchBreak || !isAdmin) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Delete" || e.key === "Backspace") {
        const target = e.target as HTMLElement | null;
        if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
        if (target && target.isContentEditable) return;
        e.preventDefault();
        hideSwitchBreak(selectedSwitchBreak);
        setSelectedSwitchBreak(null);
      } else if (e.key === "Escape") {
        setSelectedSwitchBreak(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedSwitchBreak, isAdmin, hideSwitchBreak]);

  // Click outside deselects
  useEffect(() => {
    if (!selectedSwitchBreak) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-switch-break]")) return;
      setSelectedSwitchBreak(null);
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [selectedSwitchBreak]);


  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (selectedDate) {
      setNewEventDate(format(selectedDate, "yyyy-MM-dd"));
    }
  }, [selectedDate]);

  const days = useMemo(() => {
    if (viewMode === "week") {
      const end = endOfWeek(currentWeekStart, { weekStartsOn: 1 });
      return eachDayOfInterval({ start: currentWeekStart, end });
    }
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentMonth, currentWeekStart, viewMode]);

  const weekDays = useMemo(() => {
    const end = endOfWeek(currentWeekStart, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: currentWeekStart, end });
  }, [currentWeekStart]);

  const goBack = () => {
    if (viewMode === "month") setCurrentMonth(subMonths(currentMonth, 1));
    else setCurrentWeekStart(subWeeks(currentWeekStart, 1));
  };

  const goForward = () => {
    if (viewMode === "month") setCurrentMonth(addMonths(currentMonth, 1));
    else setCurrentWeekStart(addWeeks(currentWeekStart, 1));
  };

  const [todayPulseKey, setTodayPulseKey] = useState(0);
  const goToday = () => {
    setCurrentMonth(new Date());
    setCurrentWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }));
    setTodayPulseKey((n) => n + 1);
  };

  const todayButtonLabel = useMemo(() => {
    if (viewMode === "month") {
      const label = format(currentMonth, "LLLL", { locale: cs });
      return label.charAt(0).toUpperCase() + label.slice(1);
    }
    const we = endOfWeek(currentWeekStart, { weekStartsOn: 1 });
    return `${format(currentWeekStart, "d.M.")}–${format(we, "d.M.")}`;
  }, [viewMode, currentMonth, currentWeekStart]);

  const headerLabel =
    viewMode === "month"
      ? format(currentMonth, "LLLL yyyy", { locale: cs })
      : `${format(currentWeekStart, "d. MMM", { locale: cs })} – ${format(
          endOfWeek(currentWeekStart, { weekStartsOn: 1 }),
          "d. MMM yyyy",
          { locale: cs }
        )}`;

  const addEvent = async () => {
    if (!newEventTitle.trim()) return;
    const dateStr = newEventDate || (selectedDate ? format(selectedDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"));
    const evData = {
      date: dateStr,
      title: newEventTitle.trim(),
      color: newEventColor,
      hour: newEventAllDay ? undefined : newEventHour,
      endHour: newEventAllDay ? undefined : newEventEndHour,
      allDay: newEventAllDay,
    };
    if (newEventRecurrence === "none" && newEventEndDate && newEventEndDate > dateStr) (evData as any).endDate = newEventEndDate;
    if (newEventRecurrence !== "none") {
      const seriesId = await addRecurringSeries(evData, newEventRecurrence, newEventRecurrenceEnd);
      if (seriesId) {
        pushAction({
          undo: () => removeSeries(seriesId),
          redo: () => addRecurringSeries(evData, newEventRecurrence, newEventRecurrenceEnd),
        });
      }
    } else {
      const added = await addEventToDb(evData);
      if (added) {
        pushAction({
          undo: () => removeEventFromDb(added.id),
          redo: () => addEventToDb({ ...evData, id: added.id }),
        });
      }
    }
    setNewEventTitle("");
    setNewEventRecurrence("none");
    setShowNewEventDialog(false);
  };

  const openNewEventDialog = () => {
    setNewEventTitle("");
    setNewEventHour(9);
    setNewEventEndHour(10);
    setNewEventColor(EVENT_COLORS[0].value);
    setNewEventDate(selectedDate ? format(selectedDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"));
    setNewEventRecurrence("none");
    setNewEventEndDate("");
    setNewEventRecurrenceEnd(format(addMonths(selectedDate ?? new Date(), 3), "yyyy-MM-dd"));
    setShowNewEventDialog(true);
  };

  const removeEvent = async (id: string) => {
    const ev = events.find((e) => e.id === id);
    await removeEventFromDb(id);
    if (ev) {
      pushAction({
        undo: () => addEventToDb({ id: ev.id, date: ev.date, title: ev.title, color: ev.color, hour: ev.hour ?? undefined, endHour: ev.endHour ?? undefined, allDay: ev.allDay, endDate: ev.endDate ?? null }),
        redo: () => removeEventFromDb(ev.id),
      });
    }
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setEditTitle(ev.title);
    setEditHour(ev.hour ?? 9);
    setEditEndHour(ev.endHour ?? (ev.hour !== undefined ? ev.hour + 1 : 10));
    setEditColor(ev.color);
    setEditEndDate(ev.endDate ?? "");
  };

  const saveEditEvent = async () => {
    if (!editingEvent) return;
    const isAllDay = !!editingEvent.allDay;
    const prevData: any = { title: editingEvent.title, hour: editingEvent.hour, endHour: editingEvent.endHour, color: editingEvent.color, endDate: editingEvent.endDate ?? null };
    const newData: any = isAllDay
      ? { title: editTitle, color: editColor, hour: null, endHour: null, allDay: true }
      : { title: editTitle, hour: editHour, endHour: editEndHour, color: editColor };
    if (!editingEvent.seriesId) newData.endDate = editEndDate && editEndDate > editingEvent.date ? editEndDate : null;
    const evId = editingEvent.id;
    await updateEventInDb(evId, newData);
    pushAction({
      undo: () => updateEventInDb(evId, prevData),
      redo: () => updateEventInDb(evId, newData),
    });
    setEditingEvent(null);
  };

  const openEditShift = (shift: DisplayShift) => {
    setEditingShift(shift);
    const override = shiftTimeOverrides[shift.shiftKey];
    setEditShiftStart(override?.startHour ?? shift.startHour);
    setEditShiftEnd(override?.endHour ?? shift.endHour);
  };

  const saveEditShift = async () => {
    if (!editingShift) return;
    const start = snapQuarter(editShiftStart);
    const end = Math.max(snapQuarter(editShiftEnd), start + QUARTER);
    await setShiftTime(editingShift.shiftKey, start, Math.min(end, 24));
    setEditingShift(null);
  };

  const occursOn = (e: CalendarEvent, ds: string) => e.date === ds || (!!e.endDate && e.endDate > e.date && e.date <= ds && ds <= e.endDate);
  const multiDayLabel = (e: CalendarEvent, ds: string) => {
    if (!e.endDate || e.endDate <= e.date) return "";
    const total = differenceInDays(parseISO(e.endDate), parseISO(e.date)) + 1;
    const idx = differenceInDays(parseISO(ds), parseISO(e.date)) + 1;
    return `${idx}/${total}`;
  };
  const getEventsForDate = (date: Date) =>
    events.filter((e) => occursOn(e, format(date, "yyyy-MM-dd")));
  const getTodosForDate = (date: Date) => {
    if (!FEATURES.todosInCalendar) return [];
    const ds = format(date, "yyyy-MM-dd");
    return todos.filter((t) => !t.completed && t.deadline && format(t.deadline, "yyyy-MM-dd") === ds);
  };

  const getEventsForDateAndHour = (date: Date, hour: number) =>
    events.filter((e) => occursOn(e, format(date, "yyyy-MM-dd")) && e.hour === hour);

  const getHourTop = (hour: number) =>
    HOURS.slice(0, hour).reduce((sum, h) => sum + getHourHeight(h), 0);
  const timeToY = (t: number) => {
    const fullH = Math.floor(t);
    const frac = t - fullH;
    let acc = 0;
    for (let i = 0; i < fullH && i < 24; i++) acc += getHourHeight(i);
    if (fullH < 24) acc += frac * getHourHeight(fullH);
    return acc;
  };
  const totalGridHeight = HOURS.reduce((sum, h) => sum + getHourHeight(h), 0);

  const currentHour = now.getHours();
  const currentTimeTop = getHourTop(currentHour) + (now.getMinutes() / 60) * getHourHeight(currentHour);
  const isCurrentWeek = weekDays.some((d) => isSameDay(d, now));
  const currentDayIndex = weekDays.findIndex((d) => isSameDay(d, now));

  const resolveShiftFromKey = (shiftKey: string, dayKey: string): DisplayShift | null => {
    const [sourceDayKey, sourceIndexRaw] = shiftKey.split(":");
    const sourceIndex = Number(sourceIndexRaw);
    const [year, month, day] = sourceDayKey.split("-").map(Number);
    const defaults = getDefaultShiftsForDay(new Date(year, month - 1, day));
    const base = swappedDays.has(sourceDayKey) ? swapShifts(defaults) : defaults;
    const baseShift = base[sourceIndex];

    if (!baseShift) return null;

    let result: Shift = baseShift;
    const timeOverride = shiftTimeOverrides[shiftKey];
    if (timeOverride) {
      result = { ...result, startHour: timeOverride.startHour, endHour: timeOverride.endHour };
    }

    if (locationOverrides[shiftKey]) {
      const isHome = result.location === "Z domu";
      result = {
        ...result,
        location: isHome ? "Kancelář" : "Z domu",
        icon: isHome ? "office" as const : "home" as const,
        bgClass: result.person === "Tadeáš"
          ? (isHome ? "bg-shift-office/35" : "bg-gradient-to-br from-amber-400/40 via-orange-400/35 to-amber-600/40")
          : result.bgClass,
        textClass: result.person === "Tadeáš"
          ? (isHome ? "text-shift-office" : "text-amber-700 dark:text-amber-200")
          : result.textClass,
        borderClass: result.person === "Tadeáš"
          ? (isHome ? "border-shift-office/60" : "border-amber-500/70")
          : result.borderClass,
      };
    }

    return {
      ...result,
      shiftKey,
      dayKey,
      sourceDayKey,
      sourceIndex,
    };
  };

  const getShiftsForDay = (day: Date): DisplayShift[] => {
    if (!FEATURES.shifts) return [];
    const dayKey = format(day, "yyyy-MM-dd");
    const defaults = getDefaultShiftsForDay(day);
    const localKeys = defaults
      .map((_, index) => `${dayKey}:${index}`)
      .filter((shiftKey) => (shiftDayOverrides[shiftKey] ?? dayKey) === dayKey && !hiddenShifts.has(shiftKey));

    const incomingKeys = Object.entries(shiftDayOverrides)
      .filter(([shiftKey, targetDayKey]) => targetDayKey === dayKey && !shiftKey.startsWith(`${dayKey}:`) && !hiddenShifts.has(shiftKey))
      .map(([shiftKey]) => shiftKey);

    return [...localKeys, ...incomingKeys]
      .map((shiftKey) => resolveShiftFromKey(shiftKey, dayKey))
      .filter((shift): shift is DisplayShift => shift !== null)
      .sort((a, b) => a.startHour - b.startHour || a.sourceDayKey.localeCompare(b.sourceDayKey) || a.sourceIndex - b.sourceIndex);
  };

  const { balance: tokensBalance, spend: spendToken, grant: grantToken } = useTokens();

  /**
   * Toggle Tadeáš's shift location between Kancelář <-> Z domu.
   * Costs 1 token (returns it on revert). Admin bypass.
   * Locked once shift has started.
   */
  const toggleShiftLocation = async (shiftKey: string, dayKey: string): Promise<{ ok: boolean; reason?: string }> => {
    const shift = resolveShiftFromKey(shiftKey, dayKey);
    if (!shift) return { ok: false, reason: "Směna nenalezena" };
    if (shift.person !== "Tadeáš") {
      // Non-Tadeáš shifts: keep old behavior, no token cost
      toggleLocation(shiftKey);
      return { ok: true };
    }

    // Lock check: shift already started
    const [y, m, d] = dayKey.split("-").map(Number);
    const shiftStart = new Date(y, m - 1, d, shift.startHour, 0, 0);
    if (!isAdmin && new Date() >= shiftStart) {
      toast.error("Směna už začala – nelze měnit místo.");
      return { ok: false, reason: "locked" };
    }

    const isCurrentlyOverridden = !!locationOverrides[shiftKey];
    // If currently toggled (= Tadeáš working from home), reverting refunds the token
    if (isCurrentlyOverridden) {
      toggleLocation(shiftKey);
      await grantToken("swap_refund", { shiftKey, note: isAdmin ? "admin revert" : undefined });
      toast.success("🪙 Token vrácen");
      return { ok: true };
    }

    // Switching to "Z domu" costs 1 token (also for admin)
    if (tokensBalance <= 0) {
      toast.error("Nemáš žádné tokeny.");
      return { ok: false, reason: "no-tokens" };
    }
    const ok = await spendToken("swap_spend", { shiftKey, note: isAdmin ? "admin swap" : undefined });
    if (!ok) {
      toast.error("Nepodařilo se utratit token.");
      return { ok: false };
    }
    toast.success(isAdmin ? "🏠 Z domu (–1 🪙, admin)" : "🏠 Tadeáš pracuje z domu (–1 🪙)");
    toggleLocation(shiftKey);
    return { ok: true };
  };

  const handleSwapShift = () => {
    if (!selectedDate) return;
    const key = format(selectedDate, "yyyy-MM-dd");
    toggleSwapDay(key);
  };

  // Event spans multiple hours in weekly view
  const getEventBlocksForDay = (day: Date) => {
    const dayEvents = events.filter((e) => occursOn(e, format(day, "yyyy-MM-dd")) && e.hour !== undefined && !e.allDay && !isMultiDayEvent(e));
    return dayEvents;
  };

  const MONTH_GENITIVE = ["ledna","února","března","dubna","května","června","července","srpna","září","října","listopadu","prosince"];
  const todayLabel = useMemo(() => {
    const dayName = format(now, "EEEE", { locale: cs });
    return `Dnes je ${dayName}, ${format(now, "d")}. ${MONTH_GENITIVE[now.getMonth()]}`;
  }, [now]);

  const monthWeeks = Array.from({ length: days.length / 7 }, (_, index) => days.slice(index * 7, index * 7 + 7));
  const weekLanes = calendarEventLanes(events, weekDays.map(day => format(day, "yyyy-MM-dd")));
  const weekSingleRows = Math.max(0, ...weekDays.map(day =>
    getEventsForDate(day).filter(event => event.allDay && !isMultiDayEvent(event)).length + getBirthdaysForDate(birthdays, day).length
  ));
  const renderEventBars = (layout: ReturnType<typeof calendarEventLanes>, top: number) => (
    <div className="absolute inset-x-0 grid grid-cols-7 pointer-events-none z-10" style={{ top, gridAutoRows: "22px" }}>
      {layout.segments.map(({ event, start, end, lane }) => (
        <Button
          key={event.id}
          data-event-bar={event.id}
          variant="ghost"
          title={event.title}
          aria-label={`Upravit událost ${event.title}`}
          className={cn("pointer-events-auto mx-0.5 h-5 min-w-0 justify-start overflow-hidden rounded-md border px-1.5 py-0 text-[10px] font-semibold hover:opacity-80", isHexColor(event.color) ? "" : event.color)}
          style={{ gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 1, ...(isHexColor(event.color) ? hexEventStyle(event.color) : {}) }}
          onClick={click => { click.stopPropagation(); openEditEvent(event); }}
        >
          <span className="truncate">{event.title}</span>
        </Button>
      ))}
    </div>
  );

  return (
    <div className="space-y-6" onClick={() => setSelectedDate(null)}>
      {/* Italy Savings Banner */}
      {FEATURES.italySavings && <ItalySavingsBanner />}
        {FEATURES.rewards && <RewardsBanner />}

      {/* Header */}
      <div>
        <h2
          className="text-2xl font-bold text-foreground cursor-pointer hover:text-primary transition-colors select-none w-fit"
          onClick={(e) => { e.stopPropagation(); goToday(); }}
          title="Skočit na aktuální týden"
        >{todayLabel}</h2>
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground capitalize">
            {headerLabel}
          </p>
        <div className="flex gap-1 items-center">
          {FEATURES.tokens && <TokensBadge className="mr-2" />}
          <Button
            variant="default"
            size="sm"
            className="h-8 px-3 gap-1.5 mr-2"
            onClick={openNewEventDialog}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Událost</span>
          </Button>
          {isAdmin && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2 gap-1.5 mr-2 border-amber-300 text-amber-700 hover:bg-amber-50"
              onClick={() => setBirthdayManagerOpen(true)}
              title="Spravovat narozeniny"
            >
              <Cake className="h-4 w-4" />
              <span className="hidden md:inline">Narozeniny</span>
            </Button>
          )}
          <div className="flex rounded-lg border border-border bg-muted p-0.5 mr-2">
            <Button
              variant={viewMode === "month" ? "default" : "ghost"}
              size="sm"
              className="h-8 px-3 gap-1.5"
              onClick={() => setViewMode("month")}
            >
              <CalendarDays className="h-4 w-4" />
              <span className="hidden sm:inline">Měsíc</span>
            </Button>
            <Button
              variant={viewMode === "week" ? "default" : "ghost"}
              size="sm"
              className="h-8 px-3 gap-1.5"
              onClick={() => setViewMode("week")}
            >
              <CalendarRange className="h-4 w-4" />
              <span className="hidden sm:inline">Týden</span>
            </Button>
          </div>
          <Button variant="ghost" size="icon" onClick={goBack}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <Button variant="ghost" size="sm" onClick={goToday} className="text-xs">
            {todayButtonLabel}
          </Button>
          <Button variant="ghost" size="icon" onClick={goForward}>
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] 2xl:grid-cols-[1fr_476px]">
        {/* Calendar */}
        {viewMode === "month" ? (
          <div className="glass rounded-2xl p-4 animate-fade-in">
            {FEATURES.steps && <StepsCard days={weekDays} />}
            {FEATURES.steps && <div className="h-2" />}
            <div className="mb-2 grid grid-cols-7 gap-1">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-2 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {day}
                </div>
              ))}
            </div>
            <div className="space-y-1">
              {monthWeeks.map(week => {
                const lanes = calendarEventLanes(events, week.map(day => format(day, "yyyy-MM-dd")));
                return (
                <div key={week[0].toISOString()} className="relative grid grid-cols-7 gap-1">
                  {renderEventBars(lanes, 54)}
              {week.map((day) => {
                const dayEvents = getEventsForDate(day).filter(event => !isMultiDayEvent(event));
                const dayShifts = getShiftsForDay(day);
                const selected = selectedDate && isSameDay(day, selectedDate);
                return (
                  <button
                    key={day.toISOString()}
                    onClick={(e) => { e.stopPropagation(); setSelectedDate(day); }}
                    className={cn(
                      "relative flex min-h-[80px] flex-col items-start rounded-xl p-2 text-sm transition-all hover:bg-accent",
                      !isSameMonth(day, currentMonth) && "opacity-30",
                      selected && "ring-2 ring-primary bg-accent",
                      isToday(day) && "bg-primary/5",
                isBirthday(day) && !selected && "bg-gradient-to-br from-amber-200 to-pink-200 ring-2 ring-amber-400 shadow-md",
                  !isBirthday(day) && !selected && getBirthdaysForDate(birthdays, day).length > 0 && "bg-gradient-to-br from-amber-50 to-pink-50/70",
                  isAnniversary(day) && !selected && !isBirthday(day) && getBirthdaysForDate(birthdays, day).length === 0 && "ring-2 ring-rose-400 shadow-md overflow-hidden"
                    )}
                  >
                    <span
                      key={isToday(day) ? `today-${todayPulseKey}` : undefined}
                      className={cn(
                        "mb-1 flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium",
                        isToday(day) && "bg-primary text-primary-foreground",
                        isToday(day) && todayPulseKey > 0 && "animate-today-pulse"
                      )}
                    >
                      {format(day, "d")}
                    </span>
                    {isBirthday(day) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center gap-1 -translate-y-[5%]">
                <span className="text-2xl leading-none">🎂</span>
                <span className="text-2xl text-amber-700 leading-tight"  style={{fontFamily: "'Dancing Script', cursive"}}>{BIRTHDAY_NAMES[format(day, "MM-dd")]}</span>
              </div>
            )}
{isAnniversary(day) && !isBirthday(day) && (
                <div className="absolute inset-0 pointer-events-none" style={{ borderRadius: 'inherit' }}>
                  <div style={{
                    position: "absolute",
                    inset: 0,
                    backgroundImage: "url('/hearts-bg.jpg')",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    opacity: 0.25,
                    mixBlendMode: "multiply",
                    borderRadius: 'inherit',
                  }} />
                </div>
              )}
              {!isBirthday(day) && NAME_DAYS[format(day, "MM-dd")] && (
                      <span className={cn(
                        "text-[9px] leading-none mb-0.5 truncate w-full",
                        FAMILY_NAMES.has(NAME_DAYS[format(day, "MM-dd")])
                          ? "text-primary font-semibold"
                          : "text-muted-foreground/70"
                      )}>
                        {NAME_DAYS[format(day, "MM-dd")]}
                      </span>
                    )}
                    <div aria-hidden="true" className="w-full shrink-0" style={{ height: lanes.laneCount * 22 + 4 }} />
                    {dayShifts.length > 0 && (
                      <div className="flex flex-col gap-0.5 w-full">
                        {dayShifts.map((shift, si) => (
                          <div key={si} className={cn("flex items-center gap-1 rounded px-1 py-0.5", shift.bgClass)}>
                            <span className={cn("text-[10px] font-bold leading-none", shift.textClass)}>
                              {shift.person.charAt(0)}
                            </span>
                            {shift.icon === "office"
                              ? <Briefcase className={cn("h-2.5 w-2.5", shift.textClass)} />
                              : <Home className={cn("h-2.5 w-2.5", shift.textClass)} />}
                            <span className={cn("text-[9px] opacity-60 leading-none", shift.textClass)}>
                              {floatToTime(shift.startHour)}–{floatToTime(shift.endHour)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex w-full flex-col gap-0.5 mt-0.5">
                      {getBirthdaysForDate(birthdays, day).map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium border border-amber-300/60 bg-gradient-to-r from-amber-100 to-pink-100 text-amber-800"
                          title={`${b.name} – narozeniny`}
                        >
                          <Cake className="h-2.5 w-2.5 shrink-0 text-amber-600" />
                          <span className="truncate">{b.name}</span>
                        </div>
                      ))}
                      {dayEvents.slice(0, 2).map((ev) => {
                        const md = ""; // Multi-day events are rendered as shared bars above.
                        return (
                        <div key={ev.id} onClick={(e) => { e.stopPropagation(); setSelectedDate(day); openEditEvent(ev); }} className={cn("truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium border", isHexColor(ev.color) ? "" : ev.color)} style={isHexColor(ev.color) ? hexEventStyle(ev.color) : undefined}>
                          {md && <span className="opacity-60 mr-1">{md}</span>}{ev.title}
                        </div>
                        );
                      })}
                      {getTodosForDate(day).slice(0, 3).map((t) => (
                        <div key={`todo-${t.id}`} className="flex items-center gap-1 px-0.5 text-[10px] leading-tight w-full" title={t.text}>
                          <span
                            role="checkbox"
                            aria-checked={t.completed}
                            onClick={(e) => { e.stopPropagation(); handleToggleTodo(t.id); }}
                            className={cn("h-2.5 w-2.5 shrink-0 rounded-[3px] border cursor-pointer", t.person === "Barča" ? "border-pink-500" : "border-sky-500", t.completed && (t.person === "Barča" ? "bg-pink-500" : "bg-sky-500"))}
                          />
                          <span className={cn("truncate", t.person === "Barča" ? "text-pink-700 dark:text-pink-300" : "text-sky-700 dark:text-sky-300", t.completed && "line-through opacity-60")}>{t.text}</span>
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="text-[10px] text-muted-foreground">+{dayEvents.length - 2}</span>
                      )}
                    </div>
                  </button>
                );
              })}
                </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Weekly timeline view */
          <div className="glass rounded-2xl overflow-hidden animate-fade-in">
            {FEATURES.steps && <div className="py-2 border-b border-border"><StepsCard leadingSpacer days={weekDays} /></div>}
            <div className="overflow-y-auto scrollbar-hidden max-h-[600px] 2xl:max-h-[900px] relative" ref={timelineRef}>
            <div className="grid border-b border-border sticky top-0 z-20 bg-background/80 backdrop-blur-md" style={{ gridTemplateColumns: "60px repeat(7, 1fr)" }}>
              <div className="border-r border-border flex items-center justify-center relative">
                {isAdmin && FEATURES.shifts && weekDays.some((d) => hiddenSwitchBreaks.has(format(d, "yyyy-MM-dd"))) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Obnovit separátory"
                    aria-label="Obnovit separátory"
                    className="h-6 w-6 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent"
                    onClick={() => {
                      weekDays.forEach((d) => {
                        const k = format(d, "yyyy-MM-dd");
                        if (hiddenSwitchBreaks.has(k)) restoreSwitchBreak(k);
                      });
                    }}
                  >
                    <RefreshCcw className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
              {weekDays.map((day) => (
                <button
                  key={day.toISOString()}
                  onClick={(e) => { e.stopPropagation(); setSelectedDate(day); }}
                  className={cn(
                    "flex flex-col items-center py-3 transition-colors hover:bg-accent",
                    selectedDate && isSameDay(day, selectedDate) && "bg-accent",
                    isToday(day) && "bg-primary/5",
              isBirthday(day) && "bg-gradient-to-b from-amber-100 to-pink-100 ring-1 ring-amber-200",
              !isBirthday(day) && getBirthdaysForDate(birthdays, day).length > 0 && "bg-gradient-to-b from-amber-50 to-pink-50/60",
              format(day, "dd") === "20" && !isBirthday(day) && getBirthdaysForDate(birthdays, day).length === 0 && "bg-gradient-to-b from-red-100 to-rose-50 ring-1 ring-red-200"
                  )}
                >
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase">
                    {format(day, "EEEEEE", { locale: cs })}
                  </span>
                  <span
                    key={isToday(day) ? `today-w-${todayPulseKey}` : undefined}
                    className={cn(
                      "mt-1 flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold",
                      isToday(day) && "bg-primary text-primary-foreground",
                      isToday(day) && todayPulseKey > 0 && "animate-today-pulse"
                    )}
                  >
                    {format(day, "d")}
                  </span>
                  {NAME_DAYS[format(day, "MM-dd")] && (
                    <span className={cn(
                      "text-[9px] leading-none mt-0.5 truncate max-w-full px-1",
                      FAMILY_NAMES.has(NAME_DAYS[format(day, "MM-dd")])
                        ? "text-primary font-semibold"
                        : "text-muted-foreground/60"
                    )}>
                      {NAME_DAYS[format(day, "MM-dd")]}
                    </span>
                  )}
                </button>
              ))}
            </div>
              <div data-all-day-band className="relative border-b border-border bg-background/60" style={{ height: Math.max(0, (weekLanes.laneCount + weekSingleRows) * 22 + 8), display: weekLanes.laneCount + weekSingleRows ? undefined : "none" }}>
                <div className="absolute inset-y-0 left-[60px] right-0">
                  {renderEventBars(weekLanes, 4)}
                </div>
                {/* Celodenní události – plovoucí nad kalendářem */}
                {weekDays.map((day, dayIdx) => {
                  const allDayEvs = events.filter(e => occursOn(e, format(day, "yyyy-MM-dd")) && e.allDay && !isMultiDayEvent(e));
                  if (allDayEvs.length === 0) return null;
                  return allDayEvs.map((ev, evIdx) => {
                    const isHex = isHexColor(ev.color);
                    const borderColor = !isHex ? (ev.color.split(" ").find(c => c.startsWith("border-"))?.replace(/\/\d+$/, "") || "border-primary") : "";
                    const textColor = !isHex ? (ev.color.split(" ").find(c => c.startsWith("text-")) || "text-foreground") : "";
                    return (
                      <div
                        key={ev.id}
                        className="absolute z-30"
                        style={{
                          top: 4 + (weekLanes.laneCount + evIdx) * 22,
                          left: `calc(60px + ${dayIdx} * ((100% - 60px) / 7) + 2px)`,
                          width: `calc((100% - 60px) / 7 - 4px)`,
                        }}
                      >
                        <div
                          className={cn(
                            "flex items-center rounded-md px-1.5 py-0.5 cursor-pointer hover:opacity-90 transition-opacity",
                            "bg-card/90 backdrop-blur-sm border-l-[3px] shadow-sm",
                            borderColor
                          )}
                          style={isHex ? { borderLeftColor: ev.color } : undefined}
                          onClick={(e) => { e.stopPropagation(); openEditEvent(ev); }}
                        >
                          <span className={cn("text-[10px] font-semibold truncate", textColor)} style={isHex ? { color: ev.color } : undefined}>
                            {ev.title}
                          </span>
                        </div>
                      </div>
                    );
                  });
                })}

                {/* Narozeniny – plovoucí chipy nad kalendářem */}
                {weekDays.map((day, dayIdx) => {
                  const bdays = getBirthdaysForDate(birthdays, day);
                  if (bdays.length === 0) return null;
                  const allDayCount = events.filter(e => occursOn(e, format(day, "yyyy-MM-dd")) && e.allDay && !isMultiDayEvent(e)).length;
                  return bdays.map((b, bi) => (
                    <div
                      key={`bday-${b.id}`}
                      className="absolute z-30"
                      style={{
                        top: 4 + (weekLanes.laneCount + allDayCount + bi) * 22,
                        left: `calc(60px + ${dayIdx} * ((100% - 60px) / 7) + 2px)`,
                        width: `calc((100% - 60px) / 7 - 4px)`,
                      }}
                    >
                      <div
                        className={cn(
                          "flex items-center gap-1 rounded-md px-1.5 py-0.5 shadow-sm cursor-default",
                          "bg-gradient-to-r from-amber-100 to-pink-100 border border-amber-300/70"
                        )}
                        onClick={(e) => { e.stopPropagation(); if (isAdmin) setBirthdayManagerOpen(true); }}
                        title={`${b.name} – narozeniny${isAdmin ? " (klikni pro úpravu)" : ""}`}
                      >
                        <Cake className="h-2.5 w-2.5 shrink-0 text-amber-600" />
                        <span className="text-[10px] font-semibold truncate text-amber-800">{b.name}</span>
                      </div>
                    </div>
                  ));
                })}
                
                
              </div>
              <div className="relative" style={{ height: totalGridHeight }}>
      {/* Birthday column overlay */}
        {weekDays.map((day, dayIdx) => {
          const colWidth = `calc((100% - 60px) / 7)`;
          const left = `calc(60px + ${dayIdx} * (100% - 60px) / 7)`;
          if (format(day, "dd") !== "20") return null;
          return (
            <div
              key={`anniversary-overlay-${dayIdx}`}
              style={{
                position: "absolute",
                top: 0,
                left,
                width: colWidth,
                height: totalGridHeight,
                pointerEvents: "none",
                zIndex: 0,
                borderLeft: "1px solid rgba(180, 20, 40, 0.4)",
                borderRight: "1px solid rgba(180, 20, 40, 0.4)",
              }}
            >
              <div style={{
                position: "absolute",
                inset: 0,
                backgroundImage: "url('/hearts-bg.jpg')",
                backgroundSize: "cover",
                backgroundRepeat: "repeat",
                backgroundPosition: "center top",
                opacity: 0.3,
                mixBlendMode: "screen",
              }} />
              <div style={{
                position: "absolute",
                inset: 0,
                backgroundColor: "rgba(180, 20, 40, 0.03)",
              }} />
            </div>
          );
        })}
      {weekDays.map((day, dayIdx) => {
        if (!isBirthday(day)) return null;
        const colWidth = `calc((100% - 60px) / 7)`;
        const left = `calc(60px + ${dayIdx} * ${colWidth})`;
        return (
          <div
            key={`birthday-overlay-${dayIdx}`}
            style={{
              position: "absolute",
              top: 0,
              left,
              width: colWidth,
              height: totalGridHeight,
              pointerEvents: "none",
              zIndex: 5,
              borderLeft: '1px solid rgba(251,191,36,0.4)',
              borderRight: '1px solid rgba(251,191,36,0.4)',
              borderRadius: '0',
            }}
          >
            {/* Pozadi s pruhlednosti */}
            <div style={{
              position: "absolute",
              inset: 0,
              backgroundImage: "url('/birthday-pattern.jpg')",
              backgroundSize: "320px auto",
              backgroundRepeat: "repeat",
              backgroundPosition: "center top",
              opacity: 0.45,
              borderRadius: '4px',
            }} />
            {/* Text - plna opacita */}
            <div style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "3px",
              zIndex: 2,
            }}>
              {(BIRTHDAY_NAMES[format(day, "MM-dd")] + "   Narozeniny").split("").map((letter, i) => (
                <span key={i} style={{
                  fontFamily: "'Dancing Script', cursive",
                  fontSize: letter === " " ? "8px" : "40px",
                  fontWeight: "bold",
                  color: "rgba(180, 83, 9, 1)",
                  textShadow: "0 0 4px rgba(255,255,255,1), 1px 1px 2px rgba(0,0,0,0.95)",
                  lineHeight: letter === " " ? 1.8 : 0.8,
                  display: "block",
                  textAlign: "center",
                }}>{letter === " " ? " " : letter}</span>
              ))}
            </div>
          </div>
        );
      })}
      {HOURS.map((hour) => {
                  const h = getHourHeight(hour);
                  const top = getHourTop(hour);
                  const isNight = NIGHT_HOURS.has(hour);
                  return (
                  <div
                    key={hour}
                    className="absolute w-full grid border-b border-border/50"
                    style={{
                      top,
                      height: h,
                      gridTemplateColumns: "60px repeat(7, 1fr)",
                    }}
                  >
                    <div className={cn(
                      "flex items-start justify-end pr-2 border-r border-border font-medium",
                      isNight ? "text-[9px] text-muted-foreground/50 pt-0.5" : "text-[11px] text-muted-foreground pt-1"
                    )}>
                      {hour.toString().padStart(2, "0")}:00
                    </div>
                    {weekDays.map((day) => (
                      <div
                        key={day.toISOString()}
                        className={cn(
                          "border-r border-border/30 px-0.5 cursor-pointer hover:bg-accent/50 transition-colors relative",
                          isToday(day) && "bg-primary/[0.02]"
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          const frac = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                          const startT = hour + snapQuarter(frac);
                          const startSnap = Math.min(23.75, startT);
                          setSelectedDate(day);
                          setNewEventHour(startSnap);
                          setNewEventEndHour(Math.min(24, startSnap + 1));
                          setNewEventDate(format(day, "yyyy-MM-dd"));
                          setShowNewEventDialog(true);
                        }}
                      >
                        {!isNight && (
                          <>
                            <div className="absolute left-0 right-0 border-t border-border/15 pointer-events-none" style={{ top: "25%" }} />
                            <div className="absolute left-0 right-0 border-t border-border/30 pointer-events-none" style={{ top: "50%" }} />
                            <div className="absolute left-0 right-0 border-t border-border/15 pointer-events-none" style={{ top: "75%" }} />
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                  );
                })}

                {/* Event blocks spanning hours */}
                {weekDays.map((day, dayIdx) => {
                  const dayEvents = getEventBlocksForDay(day);
                  const colWidth = `calc((100% - 60px) / 7)`;
                  return dayEvents.map((ev) => {
                    const startH = ev.hour!;
                    const endH = ev.endHour ?? startH + 1;
                    const top = timeToY(startH);
                    const height = timeToY(endH) - top;
                    const left = `calc(60px + ${dayIdx} * ${colWidth})`;
                    return (
                      <div
                        key={ev.id}
                        className={cn(
                          "absolute rounded-md border-l-2 px-1.5 py-[2px] text-sm font-bold truncate z-10 cursor-grab group hover:opacity-80 leading-tight",
                          isHexColor(ev.color) ? "" : ev.color
                        )}
                        style={{ top: top + 2, height: Math.max(height - 4, 16), left, width: `calc(${colWidth} - 4px)`, marginLeft: 2, zIndex: 20, ...(isHexColor(ev.color) ? hexEventStyle(ev.color) : {}) }}
                        onMouseDown={(e) => {
                          if ((e.target as HTMLElement).dataset.handle) return;
                          onEventDragStart(e, ev, "move", dayIdx);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (wasDragging.current) return;
                          openEditEvent(ev);
                        }}
                      >
                        {/* Top drag handle */}
                        <div
                          data-handle="top"
                          className="absolute top-0 left-0 right-0 h-2 cursor-n-resize opacity-0 group-hover:opacity-100 flex justify-center items-center"
                          onMouseDown={(e) => onEventDragStart(e, ev, "resize-top", dayIdx)}
                        >
                          <div className="w-6 h-0.5 rounded-full bg-foreground/40 pointer-events-none" />
                        </div>
                        {(() => {
                          const blockH = Math.max(height - 4, 16);
                          const lines = Math.max(1, Math.floor((blockH - 4 - (height > 20 ? 12 : 0)) / 15));
                          return lines <= 1 ? (
                            <div className="text-xs font-bold truncate text-foreground leading-tight">{ev.title}</div>
                          ) : (
                            <div
                              className="text-xs font-bold text-foreground leading-tight whitespace-normal [overflow-wrap:anywhere] overflow-hidden"
                              style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines }}
                            >{ev.title}</div>
                          );
                        })()}
                        {height > 20 && (
                          <div className="text-[9px] font-semibold text-foreground/80 leading-tight truncate">
                            {floatToTime(startH)}–{floatToTime(endH)}
                          </div>
                        )}
                        {/* Bottom drag handle */}
                        <div
                          data-handle="bottom"
                          className="absolute bottom-0 left-0 right-0 h-2 cursor-s-resize opacity-0 group-hover:opacity-100 flex justify-center items-center"
                          onMouseDown={(e) => onEventDragStart(e, ev, "resize-bottom", dayIdx)}
                        >
                          <div className="w-6 h-0.5 rounded-full bg-foreground/40 pointer-events-none" />
                        </div>
                      </div>
                    );
                  });
                })}

                {/* Shift blocks */}
                {weekDays.map((day, dayIdx) => {
                  const shifts = getShiftsForDay(day);
                  return shifts.map((shift) => {
                    const top = timeToY(shift.startHour);
                    const height = timeToY(shift.endHour) - top;
                    const colWidth = `calc((100% - 60px) / 7)`;
                    const left = `calc(60px + ${dayIdx} * ${colWidth})`;
                    const isTadeasHome = shift.person === "Tadeáš" && shift.icon === "home";
                    const shiftGradient = isTadeasHome
                      ? `linear-gradient(180deg, hsl(35 95% 55% / 0.6), hsl(45 95% 60% / 0.25))`
                      : (() => {
                          const gradientVar = shift.person === "Tadeáš" ? "--shift-office" : "--shift-partner";
                          return `linear-gradient(180deg, hsl(var(${gradientVar}) / 0.55), hsl(var(${gradientVar}) / 0.2))`;
                        })();
                    return (
                      <div
                        key={`shift-${shift.shiftKey}`}
                        className={cn(
                          "absolute rounded-lg border-l-3 pointer-events-auto z-[5] flex flex-col justify-start px-1.5 py-1 overflow-hidden cursor-grab group",
                          shift.borderClass
                        )}
                        style={{ top, height, left, width: colWidth, zIndex: 5, background: shiftGradient }}
                        onMouseDown={(e) => {
                          if ((e.target as HTMLElement).dataset.handle) return;
                          onShiftDragStart(e, shift.sourceDayKey, shift.sourceIndex, shift, "move", dayIdx);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (wasDragging.current) return;
                          openEditShift(shift);
                        }}
                      >
                        {/* Top drag handle */}
                        <div
                          data-handle="top"
                          className="absolute top-0 left-0 right-0 h-2 cursor-n-resize opacity-0 group-hover:opacity-100 flex justify-center items-center z-10"
                          onMouseDown={(e) => onShiftDragStart(e, shift.sourceDayKey, shift.sourceIndex, shift, "resize-top", dayIdx)}
                        >
                          <div className="w-8 h-0.5 rounded-full bg-foreground/30 pointer-events-none" />
                        </div>
                        <div className={cn("flex items-center gap-1.5", shift.textClass)}>
                          {shift.icon === "office" ? <Briefcase className="h-3.5 w-3.5 shrink-0" /> : <Home className="h-3.5 w-3.5 shrink-0" />}
                          <span className="text-xs font-bold truncate" style={{color:"#1a1a1a"}}>{shift.person}</span>
                        </div>
                        {shift.location && (
                          <span className={cn("text-[11px] font-medium opacity-70 mt-0.5", shift.textClass)}>
                            {shift.location}
                          </span>
                        )}
                        <span className={cn("text-[11px] opacity-50 mt-auto", shift.textClass)}>
                          {floatToTime(shift.startHour)}–{floatToTime(shift.endHour)}
                        </span>

                        {/* Bottom drag handle */}
                        <div
                          data-handle="bottom"
                          className="absolute bottom-0 left-0 right-0 h-2 cursor-s-resize opacity-0 group-hover:opacity-100 flex justify-center items-center z-10"
                          onMouseDown={(e) => onShiftDragStart(e, shift.sourceDayKey, shift.sourceIndex, shift, "resize-bottom", dayIdx)}
                        >
                          <div className="w-8 h-0.5 rounded-full bg-foreground/30 pointer-events-none" />
                        </div>
                      </div>
                    );
                  });
                })}

                {/* SWITCH BREAK – per day, podle aktuálního rozvrhu (s admin overrides) */}
                {weekDays.map((day, dayIdx) => {
                  const dateKey = format(day, "yyyy-MM-dd");
                  if (!FEATURES.shifts) return null;
                  if (hiddenSwitchBreaks.has(dateKey)) return null;
                  const defaultBrk = getSwitchBreakForIsoDay(isoDayOf(day));
                  const override = switchBreakOverrides[dateKey];
                  const brk = override ?? defaultBrk;
                  if (!brk) return null;
                  const start = (brk as any).start ?? (brk as any).startHour ?? (brk as any).start;
                  const end = (brk as any).end ?? (brk as any).endHour ?? (brk as any).end;
                  const top = timeToY(start);
                  const height = timeToY(end) - top;
                  const colWidth = `calc((100% - 60px) / 7)`;
                  const left = `calc(60px + ${dayIdx} * ${colWidth})`;
                  const isSelected = selectedSwitchBreak === dateKey;
                  return (
                    <div
                      key={`switch-break-${dayIdx}`}
                      data-switch-break={dateKey}
                      className={`absolute z-[30] flex items-center justify-center ${isAdmin ? "cursor-move pointer-events-auto" : "pointer-events-none"}`}
                      style={{ top, height, left, width: colWidth }}
                      aria-label="SWITCH BREAK"
                      onMouseDown={(e) => {
                        if (!isAdmin) return;
                        onSwitchBreakDragStart(e, dateKey, { start, end });
                      }}
                      onClick={(e) => {
                        if (!isAdmin) return;
                        e.stopPropagation();
                        setSelectedSwitchBreak(dateKey);
                      }}
                    >
                      {/* Thin dashed divider with brand gradient */}
                      <div
                        className="absolute left-2 right-2 top-1/2 -translate-y-px h-px"
                        style={{
                          backgroundImage: isSelected
                            ? "linear-gradient(90deg, hsl(265 90% 55%), hsl(330 85% 55%), hsl(200 90% 50%))"
                            : "linear-gradient(90deg, hsl(265 80% 60% / 0.6), hsl(330 75% 60% / 0.6), hsl(200 80% 55% / 0.6))",
                          maskImage:
                            "repeating-linear-gradient(90deg, #000 0 4px, transparent 4px 8px)",
                          WebkitMaskImage:
                            "repeating-linear-gradient(90deg, #000 0 4px, transparent 4px 8px)",
                        }}
                      />
                      {/* Center swap badge — light circle with two-tone diagonal arrows */}
                      <div
                        className="relative z-[1] flex items-center justify-center w-6 h-6 rounded-full bg-background shadow-sm"
                        style={{
                          border: isSelected ? "2px solid hsl(265 80% 55%)" : "1.5px solid hsl(265 70% 78%)",
                          boxShadow: isSelected ? "0 0 0 3px hsl(265 80% 55% / 0.25)" : undefined,
                        }}
                      >
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 9 C 15 4, 9 4, 6 9" stroke="hsl(215 85% 55%)" />
                          <path d="M6 9 L9.5 8 M6 9 L7 5.5" stroke="hsl(215 85% 55%)" />
                          <path d="M6 15 C 9 20, 15 20, 18 15" stroke="hsl(270 65% 55%)" />
                          <path d="M18 15 L14.5 16 M18 15 L17 18.5" stroke="hsl(270 65% 55%)" />
                        </svg>
                      </div>
                      {isAdmin && isSelected && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            hideSwitchBreak(dateKey);
                            setSelectedSwitchBreak(null);
                          }}
                          className="absolute -top-2 -right-1 w-5 h-5 rounded-full bg-destructive text-destructive-foreground text-[11px] leading-none flex items-center justify-center shadow hover:scale-110 transition-transform z-[2]"
                          title="Odstranit separátor (Delete)"
                          aria-label="Odstranit separátor"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* TRIP DAY – sobotní pozadí */}
                {weekDays.map((day, dayIdx) => {
                  if (isoDayOf(day) !== 6) return null;
                  const colWidth = `calc((100% - 60px) / 7)`;
                  const left = `calc(60px + ${dayIdx} * ${colWidth})`;
                  return (
                    <div
                      key={`trip-day-${dayIdx}`}
                      style={{
                        position: "absolute",
                        top: 0,
                        left,
                        width: colWidth,
                        height: totalGridHeight,
                        pointerEvents: "none",
                        zIndex: 1,
                        borderLeft: "1px solid rgba(56, 132, 195, 0.4)",
                        borderRight: "1px solid rgba(56, 132, 195, 0.4)",
                        overflow: "hidden",
                      }}
                    >
                      <div style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage: "url('/trip-day-bg.png')",
                        backgroundSize: "auto 100%",
                        backgroundPosition: "center",
                        backgroundRepeat: "no-repeat",

                        opacity: 0.4,


                      }} />

                    </div>
                  );
                })}


                {/* Current time indicator */}
                {isCurrentWeek && (
                  <div
                    className="absolute pointer-events-none z-20"
                    style={{
                      top: currentTimeTop,
                      left: 0,
                      right: 0,
                    }}
                  >
                    <div
                      className="absolute flex items-center -translate-y-1/2"
                      style={{ left: 0, width: "60px" }}
                    >
                      <div className="w-full flex justify-end pr-1.5">
                        <span className="bg-destructive text-destructive-foreground text-[10px] font-bold px-1.5 py-0.5 rounded-md shadow-sm shadow-destructive/30">
                          {format(now, "HH:mm")}
                        </span>
                      </div>
                    </div>
                    <div
                      className="absolute h-[2px] bg-destructive/60 shadow-[0_0_6px_0] shadow-destructive/30"
                      style={{ left: "60px", right: 0 }}
                    />
                    {currentDayIndex >= 0 && (
                      <div
                        className="absolute w-3 h-3 rounded-full bg-destructive -translate-y-[5px] shadow-md shadow-destructive/40"
                        style={{
                          left: `calc(60px + ${currentDayIndex} * ((100% - 60px) / 7))`,
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Event sidebar */}
        <div className="glass rounded-2xl p-5 animate-slide-up" onClick={(e) => e.stopPropagation()}>
          {selectedDate ? (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-foreground">
                {format(selectedDate, "d. MMMM yyyy", { locale: cs })}
              </h3>

              {/* Shifts for selected day */}
              {viewMode === "week" && (() => {
                const dayShifts = getShiftsForDay(selectedDate);
                if (dayShifts.length === 0) return null;
                return (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Směny</h4>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs gap-1.5"
                        onClick={handleSwapShift}
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        Přehodit
                      </Button>
                    </div>
                    {dayShifts.map((shift) => (
                      <div
                        key={shift.shiftKey}
                        className={cn(
                          "flex items-center justify-between rounded-lg border-l-3 px-3 py-2.5",
                          shift.bgClass, shift.borderClass
                        )}
                      >
                        <div
                          className="flex items-center gap-2 cursor-pointer flex-1"
                          onClick={() => openEditShift(shift)}
                        >
                          {shift.icon === "office" ? <Briefcase className={cn("h-4 w-4", shift.textClass)} /> : <Home className={cn("h-4 w-4", shift.textClass)} />}
                          <div className="flex flex-col">
                            <span className={cn("text-sm font-semibold", shift.textClass)}>{shift.person}</span>
                            <span className={cn("text-xs opacity-70", shift.textClass)}>
                              {floatToTime(shift.startHour)}–{floatToTime(shift.endHour)} · {shift.location}
                            </span>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs gap-1"
                          onClick={() => toggleShiftLocation(shift.shiftKey, shift.dayKey)}
                        >
                          {shift.location === "Z domu" ? <Briefcase className="h-3.5 w-3.5" /> : <Home className="h-3.5 w-3.5" />}
                          {shift.location === "Z domu" ? "Kancelář" : "Z domu"}
                        </Button>
                      </div>
                    ))}
                  </div>
                );
              })()}

              {/* Add event form */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Nová událost</h4>
                {viewMode === "week" && !newEventAllDay && (
                  <TimeRangePicker
                    start={newEventHour}
                    end={newEventEndHour}
                    onStartChange={setNewEventHour}
                    onEndChange={setNewEventEndHour}
                  />
                )}
                {/* Color picker */}
                <div className="flex items-center gap-2 mb-1">
                  <button
                    onClick={() => setNewEventAllDay(!newEventAllDay)}
                    className={cn(
                      "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors",
                      newEventAllDay ? "bg-primary" : "bg-muted-foreground/30"
                    )}
                  >
                    <span className={cn(
                      "pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-lg transform transition-transform",
                      newEventAllDay ? "translate-x-4" : "translate-x-0"
                    )} />
                  </button>
                  <span className="text-xs text-muted-foreground">Celodenní</span>
                </div>
                <div className="flex gap-2 flex-wrap items-center">
                  {EVENT_COLORS.map((c) => (
                    <button
                      key={c.value}
                      onClick={() => setNewEventColor(c.value)}
                      className={cn(
                        "h-7 w-7 rounded-full transition-all ring-offset-2 ring-offset-background",
                        c.swatch,
                        newEventColor === c.value ? "ring-2 ring-foreground" : "hover:scale-110"
                      )}
                      title={c.label}
                    />
                  ))}
                  <label
                    className={cn(
                      "h-7 w-7 rounded-full cursor-pointer transition-all relative overflow-hidden ring-offset-2 ring-offset-background",
                      isHexColor(newEventColor) ? "ring-2 ring-foreground" : "hover:scale-110"
                    )}
                    style={{ background: isHexColor(newEventColor) ? newEventColor : "conic-gradient(from 0deg, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)" }}
                    title="Vlastní barva"
                  >
                    <input
                      type="color"
                      value={isHexColor(newEventColor) ? newEventColor : "#8b5cf6"}
                      onChange={(e) => setNewEventColor(e.target.value)}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </label>
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Nová událost..."
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addEvent()}
                    className="flex-1"
                  />
                  <Button size="icon" onClick={addEvent}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex gap-2 items-center">
                  <select
                    value={newEventRecurrence}
                    onChange={(e) => setNewEventRecurrence(e.target.value as typeof newEventRecurrence)}
                    className="flex-1 h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="none">Neopakovat</option>
                    <option value="daily">Denně</option>
                    <option value="weekly">Týdně</option>
                    <option value="biweekly">Každé 2 týdny</option>
                    <option value="monthly">Měsíčně</option>
                  </select>
                  {newEventRecurrence !== "none" && (
                    <Input
                      type="date"
                      value={newEventRecurrenceEnd}
                      min={newEventDate}
                      onChange={(e) => setNewEventRecurrenceEnd(e.target.value)}
                      className="flex-1 h-9 text-xs"
                      title="Opakovat do"
                    />
                  )}
                </div>
              </div>

              {/* Event list */}
              <div className="space-y-2">
                {getTodosForDate(selectedDate).map((t) => (
                  <label key={`todo-${t.id}`} className="flex items-center gap-2 rounded-lg px-3 py-1.5 border border-dashed cursor-pointer">
                    <input type="checkbox" checked={t.completed} onChange={() => handleToggleTodo(t.id)} className={cn("h-3.5 w-3.5", t.person === "Barča" ? "accent-pink-500" : "accent-sky-500")} />
                    <span className={cn("text-sm", t.person === "Barča" ? "text-pink-700 dark:text-pink-300" : "text-sky-700 dark:text-sky-300", t.completed && "line-through opacity-60")}>{t.text}</span>
                  </label>
                ))}
                {getEventsForDate(selectedDate).length === 0 ? (
                  <p className="text-sm text-muted-foreground">Žádné události</p>
                ) : (
                  getEventsForDate(selectedDate).map((ev) => (
                    <div key={ev.id} className={cn("flex items-center justify-between rounded-lg px-3 py-2 border", isHexColor(ev.color) ? "" : ev.color)} style={isHexColor(ev.color) ? hexEventStyle(ev.color) : undefined}>
                      <div
                        className="flex flex-col cursor-pointer flex-1"
                        onClick={() => openEditEvent(ev)}
                      >
                        <span className="text-sm font-medium">{ev.title}{multiDayLabel(ev, format(selectedDate, "yyyy-MM-dd")) && <span className="ml-1.5 text-[10px] opacity-60">{multiDayLabel(ev, format(selectedDate, "yyyy-MM-dd"))}</span>}</span>
                        {ev.hour !== undefined && (
                          <span className="text-[10px] opacity-70">
                            {floatToTime(ev.hour)}
                            {ev.endHour !== undefined && `–${floatToTime(ev.endHour)}`}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEditEvent(ev)} className="rounded-full p-0.5 hover:bg-foreground/10">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => removeEvent(ev.id)} className="rounded-full p-0.5 hover:bg-foreground/10">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {(todosLoading || hourlyLoading) ? (
                <div className="space-y-2">
                  <div className="rounded-lg bg-muted/40 animate-pulse" style={{ height: 24, width: '40%' }} />
                  <div className="rounded-lg bg-muted/40 animate-pulse" style={{ height: 48 }} />
                  <div className="rounded-lg bg-muted/40 animate-pulse" style={{ height: 48 }} />
                  <div className="rounded-lg bg-muted/40 animate-pulse" style={{ height: 48 }} />
                </div>
              ) : (
            <div className="animate-fade-in">{(() => {
              const today = startOfDay(new Date());
              const tomorrow = addDays(today, 1);
              const urgentTodos = todos.filter((t) => {
                if (t.completed || !t.deadline) return false;
                const target = startOfDay(t.deadline);
                return isBefore(target, today) || isSameDay(target, today) || isSameDay(target, tomorrow);
              });
              // Per-person + per-category fallback: if a person has no overdue/today/tomorrow
              // tasks in a given category, show their single next upcoming task in that category.
              const persons = ["Tadeáš", "Barča"] as const;
              const categories = ["work", "home"] as const;
              const fallbackTodos: Todo[] = [];
              persons.forEach((p) => {
                categories.forEach((c) => {
                  const hasUrgent = urgentTodos.some((t) => t.person === p && t.category === c);
                  if (hasUrgent) return;
                  const next = todos
                    .filter((t) => !t.completed && t.deadline && t.person === p && t.category === c && startOfDay(t.deadline).getTime() > tomorrow.getTime())
                    .sort((a, b) => a.deadline!.getTime() - b.deadline!.getTime())[0];
                  if (next) fallbackTodos.push(next);
                });
              });
              const combined = [...urgentTodos, ...fallbackTodos];
              const workTodos = combined.filter((t) => t.category === "work").sort((a, b) => a.deadline!.getTime() - b.deadline!.getTime());
              const homeTodos = combined.filter((t) => t.category === "home").sort((a, b) => a.deadline!.getTime() - b.deadline!.getTime());

              const TodoItem = ({ todo }: { todo: Todo }) => {
                const target = startOfDay(todo.deadline!);
                const isOverdue = isBefore(target, today);
                const isTodayTask = isSameDay(target, today);
                const daysLate = isOverdue ? differenceInDays(today, target) : 0;
                return (
                  <div
                    onClick={() => !todo.completed && setEditingTodo(todo)}
                    className={cn(
                      "relative flex items-start gap-3 px-3 py-2 rounded-lg text-sm border cursor-pointer hover:bg-muted/30 transition-colors",
                      todo.person === "Tadeáš"
                        ? "border-shift-office/30"
                        : "border-shift-partner/30",
                      isOverdue && "bg-destructive/5",
                      isTodayTask && !isOverdue && "bg-warning/10"
                    )}>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleToggleTodo(todo.id); }}
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors mt-0.5",
                        todo.person === "Tadeáš"
                          ? "border-shift-office/40 hover:border-shift-office hover:bg-shift-office/35"
                          : "border-shift-partner/40 hover:border-shift-partner hover:bg-shift-partner/35"
                      )}
                    >
                    </button>
                    <div className="flex-1 min-w-0 pr-16">
                      <div className="text-foreground flex items-center gap-1.5 min-w-0">
                        <span className="truncate">{todo.text}</span>
                        {todo.recurrence !== "none" && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground font-normal shrink-0 whitespace-nowrap">
                            <Repeat className="h-3 w-3" />
                            {RECURRENCE_LABELS[todo.recurrence]}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className={cn(
                          "inline-flex items-center gap-1 text-xs whitespace-nowrap",
                          isOverdue && "text-destructive font-medium",
                          isTodayTask && !isOverdue && "font-medium text-orange-700 dark:text-orange-300"
                        )}>
                          {isOverdue && <AlertCircle className="h-3 w-3" />}
                          <CalendarDays className="h-3 w-3" />
                          {isTodayTask ? "Dnes" : format(todo.deadline!, "d.M.", { locale: cs })}
                          {isOverdue && (
                            <span className="text-destructive font-semibold ml-0.5 whitespace-nowrap">
                              ({daysLate} {daysLate === 1 ? "den" : daysLate < 5 ? "dny" : "dní"} zpoždění)
                            </span>
                          )}
                        </span>
                      </div>
                      {(() => {
                        const bonusPct = (() => {
                          if (isAdmin || todo.person !== "Barča" || todo.category !== "work" || todo.completed) return null;
                          // Dynamicky podle deadline – přebíjí uložený stav, dokud není úkol dokončen.
                          const today = startOfDay(new Date());
                          const dl = todo.deadline ? startOfDay(todo.deadline) : today;
                          const daysLate = differenceInDays(today, dl);
                          const dynamicBonus: 'on_time' | 'late' | 'missed' =
                            daysLate > 7 ? 'missed' : daysLate > 0 ? 'late' : 'on_time';
                          let pct: number | null = null;
                          let cls = "";
                          let icon = "";
                          if (dynamicBonus === 'on_time') {
                            pct = rewardsConfig.bonusPerTask;
                            cls = "bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-400";
                            icon = "⭐";
                          } else if (dynamicBonus === 'late') {
                            pct = rewardsConfig.bonusLate;
                            cls = "bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/40 dark:text-amber-400";
                            icon = "⏳";
                          } else {
                            pct = 0;
                            cls = "bg-red-100 text-red-600 border-red-300 dark:bg-red-900/40 dark:text-red-400";
                            icon = "✕";
                          }
                          if (pct == null) return null;
                          return { pct, cls, icon };
                        })();
                        const showAmount = !isAdmin && todo.amount != null && todo.amount > 0;
                        const showBonus = hasBonus(todo.id);
                        const customRewards = todo.person === 'Barča' ? getRewardsForTodo(todo.id) : [];
                        const xp = todo.person === 'Barča' && todo.category === 'work' ? getXpFor(todo.id, todo.text) : 0;
                        const showXp = xp > 0;
                        if (!bonusPct && !showAmount && !showBonus && !showXp && customRewards.length === 0) return null;
                        return (
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            {bonusPct && (
                              <span className={cn("inline-flex items-center gap-1 text-[10px] px-1.5 py-0 h-4 rounded border whitespace-nowrap shrink-0", bonusPct.cls)} title="Nastavený bonus">
                                {bonusPct.icon} {bonusPct.pct}%
                              </span>
                            )}
                            {showAmount && (
                              <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0 h-4 rounded border bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800/50 whitespace-nowrap shrink-0" title="Částka za úkol">
                                💰 {todo.amount!.toLocaleString('cs')} Kč
                              </span>
                            )}
                            {showBonus && (
                              <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0 h-4 rounded border bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-400 dark:border-emerald-800/50 whitespace-nowrap shrink-0" title="Bonusová částka">
                                🎁 {getBonusAmount(todo.id).toLocaleString('cs')} Kč
                              </span>
                            )}
                            {showXp && (
                              <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0 h-4 rounded border bg-violet-100 text-violet-700 border-violet-300 dark:bg-violet-900/40 dark:text-violet-300 dark:border-violet-800/50 whitespace-nowrap shrink-0" title="XP za splnění">
                                ⚡ {xp} XP
                              </span>
                            )}
                            {customRewards.map((r) => (
                              <span
                                key={r.id}
                                className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0 h-4 rounded border-warning/35 whitespace-nowrap shrink-0 shadow-none border bg-[#ffcf9e] text-orange-800"
                                title="Custom poukázka za splnění"
                              >
                                🎟️ {r.label}
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                    <Badge variant="outline" className={cn(
                      "absolute top-2 right-2 text-[10px] px-1.5 py-0 h-4 whitespace-nowrap",
                      todo.person === "Tadeáš"
                        ? "border-shift-office/40 bg-shift-office/35 text-shift-office"
                        : "border-shift-partner/40 bg-shift-partner/35 text-shift-partner"
                    )}>
                      {todo.person}
                    </Badge>
                  </div>
                );
              };

              if (workTodos.length === 0 && homeTodos.length === 0 && hourlyTasks.length === 0) {
                return (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">Žádné úkoly na dnes 🎉</p>
                    <NewHourlyTaskButton />
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-foreground">Dnešní úkoly</h3>
                    {FEATURES.rewards && <NewHourlyTaskButton />}
                  </div>
                  {FEATURES.rewards && hourlyTasks.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Progresivní ({hourlyTasks.length})</span>
                      </div>
                      <div className="space-y-1">
                        {hourlyTasks.map((t) => <HourlyTaskRow key={t.id} task={t} />)}
                      </div>
                    </div>
                  )}
                  {workTodos.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Briefcase className="h-4 w-4 text-muted-foreground" />
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Práce ({workTodos.length})</span>
                      </div>
                      <div className="space-y-1">
                        {workTodos.map((t) => <TodoItem key={t.id} todo={t} />)}
                      </div>
                    </div>
                  )}
                  {homeTodos.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Home className="h-4 w-4 text-muted-foreground" />
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Domácnost ({homeTodos.length})</span>
                      </div>
                      <div className="space-y-1">
                        {homeTodos.map((t) => <TodoItem key={t.id} todo={t} />)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Edit Event Dialog */}
      <Dialog open={!!editingEvent} onOpenChange={(open) => !open && setEditingEvent(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upravit událost</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground">Název</label>
              <Input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="mt-1"
              />
            </div>
            {editingEvent && !editingEvent.seriesId && (
            <div>
              <label className="text-sm font-medium text-foreground">Do data <span className="text-xs text-muted-foreground">(volitelné, vícedenní událost)</span></label>
              <Input type="date" value={editEndDate} min={editingEvent.date} onChange={(e) => setEditEndDate(e.target.value)} className="mt-1" />
            </div>
            )}
            <TimeRangePicker
              start={editHour}
              end={editEndHour}
              onStartChange={setEditHour}
              onEndChange={setEditEndHour}
            />
            <div>
              <label className="text-sm font-medium text-foreground">Barva</label>
              <div className="flex gap-2 mt-2 flex-wrap items-center">
                {EVENT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => setEditColor(c.value)}
                    className={cn(
                      "h-8 w-8 rounded-full transition-all ring-offset-2 ring-offset-background",
                      c.swatch,
                      editColor === c.value ? "ring-2 ring-foreground" : "hover:scale-110"
                    )}
                    title={c.label}
                  />
                ))}
                <label
                  className={cn(
                    "h-8 w-8 rounded-full cursor-pointer transition-all relative overflow-hidden ring-offset-2 ring-offset-background",
                    isHexColor(editColor) ? "ring-2 ring-foreground" : "hover:scale-110"
                  )}
                  style={{ background: isHexColor(editColor) ? editColor : "conic-gradient(from 0deg, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)" }}
                  title="Vlastní barva"
                >
                  <input
                    type="color"
                    value={isHexColor(editColor) ? editColor : "#8b5cf6"}
                    onChange={(e) => setEditColor(e.target.value)}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </div>
          <DialogFooter className="flex flex-wrap justify-between gap-2 sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  if (editingEvent) {
                    removeEvent(editingEvent.id);
                    setEditingEvent(null);
                  }
                }}
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Smazat
              </Button>
              {editingEvent?.seriesId && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (editingEvent?.seriesId) {
                      if (confirm("Opravdu smazat celou sérii opakující se události?")) {
                        removeSeries(editingEvent.seriesId);
                        setEditingEvent(null);
                      }
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Smazat celou sérii
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditingEvent(null)}>Zrušit</Button>
              <Button onClick={saveEditEvent}>Uložit</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Shift Dialog */}
      <Dialog open={!!editingShift} onOpenChange={(open) => !open && setEditingShift(null)}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-2 pr-6">
              <DialogTitle className="flex-1">Upravit směnu – {editingShift?.person}</DialogTitle>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                title="Přehodit směny"
                onClick={() => {
                  if (!editingShift) return;
                  toggleSwapDay(editingShift.dayKey);
                  setEditingShift(null);
                }}
              >
                <ArrowLeftRight className="h-4 w-4" />
              </Button>
              {editingShift?.person === "Tadeáš" && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  title={editingShift.icon === "office" ? "Změnit na Z domu" : "Změnit na Kancelář"}
                  onClick={async () => {
                    if (!editingShift) return;
                    const res = await toggleShiftLocation(editingShift.shiftKey, editingShift.dayKey);
                    if (res.ok) setEditingShift(null);
                  }}
                >
                  {editingShift.icon === "office" ? <Home className="h-4 w-4" /> : <Briefcase className="h-4 w-4" />}
                </Button>
              )}
            </div>
          </DialogHeader>
          {(() => {
            const lockTimes = !isAdmin && editingShift?.person === "Tadeáš";
            return (
          <div className="space-y-4">
            {lockTimes && (
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-200">
                ⚠️ Čas Tadeášovy směny může měnit pouze admin. Místo směny lze přehodit za 🪙 token.
              </div>
            )}
            <div className={lockTimes ? "pointer-events-none opacity-50" : ""}>
              <TimeRangePicker
                start={editShiftStart}
                end={editShiftEnd}
                onStartChange={(v) => {
                  const sv = snapQuarter(v);
                  setEditShiftStart(sv);
                  if (editShiftEnd <= sv) setEditShiftEnd(Math.min(sv + 0.25, 24));
                }}
                onEndChange={(v) => {
                  const sv = snapQuarter(v);
                  setEditShiftEnd(Math.max(sv, editShiftStart + 0.25));
                }}
              />
            </div>
          </div>
            );
          })()}
          <DialogFooter className="flex justify-between sm:justify-between">
            <Button
              variant="destructive"
              size="sm"
              disabled={!isAdmin && editingShift?.person === "Tadeáš"}
              onClick={async () => {
                if (editingShift) {
                  const key = editingShift.shiftKey;
                  await hideShift(key);
                  pushAction({
                    undo: () => unhideShift(key),
                    redo: () => hideShift(key),
                  });
                  setEditingShift(null);
                }
              }}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Smazat
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditingShift(null)}>Zrušit</Button>
              <Button
                onClick={saveEditShift}
                disabled={!isAdmin && editingShift?.person === "Tadeáš"}
              >
                Uložit
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* New Event Dialog */}
      <Dialog open={showNewEventDialog} onOpenChange={setShowNewEventDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nová událost</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground">Název</label>
              <Input
                placeholder="Název události..."
                value={newEventTitle}
                onChange={(e) => setNewEventTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addEvent()}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Datum</label>
              <Input
                type="date"
                value={newEventDate}
                onChange={(e) => setNewEventDate(e.target.value)}
                className="mt-1"
              />
            </div>
            {newEventRecurrence === "none" && (
            <div>
              <label className="text-sm font-medium text-foreground">Do data <span className="text-xs text-muted-foreground">(volitelné, vícedenní událost)</span></label>
              <Input type="date" value={newEventEndDate} min={newEventDate} onChange={(e) => setNewEventEndDate(e.target.value)} className="mt-1" />
            </div>
            )}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setNewEventAllDay(!newEventAllDay)}
                className={cn(
                  "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors",
                  newEventAllDay ? "bg-primary" : "bg-muted-foreground/30"
                )}
              >
                <span className={cn(
                  "pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-lg transform transition-transform",
                  newEventAllDay ? "translate-x-4" : "translate-x-0"
                )} />
              </button>
              <span className="text-sm text-muted-foreground">Celodenní událost</span>
            </div>
            {!newEventAllDay && (
              <TimeRangePicker
                start={newEventHour}
                end={newEventEndHour}
                onStartChange={setNewEventHour}
                onEndChange={setNewEventEndHour}
              />
            )}
            <div>
              <label className="text-sm font-medium text-foreground">Barva</label>
              <div className="flex gap-2 mt-2 flex-wrap items-center">
                {EVENT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => setNewEventColor(c.value)}
                    className={cn(
                      "h-8 w-8 rounded-full transition-all ring-offset-2 ring-offset-background",
                      c.swatch,
                      newEventColor === c.value ? "ring-2 ring-foreground" : "hover:scale-110"
                    )}
                    title={c.label}
                  />
                ))}
                <label
                  className={cn(
                    "h-8 w-8 rounded-full cursor-pointer transition-all relative overflow-hidden ring-offset-2 ring-offset-background",
                    isHexColor(newEventColor) ? "ring-2 ring-foreground" : "hover:scale-110"
                  )}
                  style={{ background: isHexColor(newEventColor) ? newEventColor : "conic-gradient(from 0deg, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)" }}
                  title="Vlastní barva"
                >
                  <input
                    type="color"
                    value={isHexColor(newEventColor) ? newEventColor : "#8b5cf6"}
                    onChange={(e) => setNewEventColor(e.target.value)}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Opakování</label>
              <select
                value={newEventRecurrence}
                onChange={(e) => setNewEventRecurrence(e.target.value as typeof newEventRecurrence)}
                className="mt-1 w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="none">Bez opakování</option>
                <option value="daily">Denně</option>
                <option value="weekly">Týdně</option>
                <option value="biweekly">Každé 2 týdny</option>
                <option value="monthly">Měsíčně</option>
              </select>
              {newEventRecurrence !== "none" && (
                <div className="mt-2">
                  <label className="text-xs text-muted-foreground">Opakovat do</label>
                  <Input
                    type="date"
                    value={newEventRecurrenceEnd}
                    min={newEventDate}
                    onChange={(e) => setNewEventRecurrenceEnd(e.target.value)}
                    className="mt-1"
                  />
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewEventDialog(false)}>Zrušit</Button>
            <Button onClick={addEvent} disabled={!newEventTitle.trim()}>Vytvořit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Todo Dialog (sdílený s TodoPage) */}
      <TodoEditDialog todo={editingTodo} onClose={() => setEditingTodo(null)} />

      {/* Birthday Manager (admin) */}
      <BirthdayManagerDialog
        open={birthdayManagerOpen}
        onOpenChange={setBirthdayManagerOpen}
        birthdays={birthdays}
        onAdd={addBirthday}
        onUpdate={updateBirthday}
        onRemove={removeBirthday}
      />
    </div>
  );
};

export default Index;
