"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";
import { useTransactionCategories } from "@/components/dashboard/use-transaction-categories";
import { getJakartaDateParts, type GroupBillingSchedule } from "@/lib/groups/billing-schedule";
import { formatRupiahInput, parseRupiahInput } from "@/lib/groups/money";

type GroupRole = "ADMIN" | "MEMBER";
type MemberRole = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER" | "TREASURER";
type BillingFrequency = GroupBillingSchedule["frequency"];
type FlowType = "income" | "expense";
type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED";
type GroupPage = "home" | "create" | "join" | "group" | "admin" | "entry";
type ContributionCycle = "monthly" | "anytime";

type GroupQris = {
  fileName: string;
  imageDataUrl: string;
};

type BankAccount = {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
};

type Member = {
  userId?: string;
  isCurrentUser?: boolean;
  joinedAt?: string;
  name: string;
  contact: string;
  role: MemberRole;
  note?: string;
};

type NewGroupData = {
  name: string;
  description: string;
  monthlyTarget: number | null;
  contributionCycle: ContributionCycle;
};

type GroupPreview = {
  id: string;
  name: string;
  joinCode: string;
  ownerName: string;
  memberCount: number;
};

type GroupTransaction = {
  id: string;
  title: string;
  amount: number;
  type: FlowType;
  category: string;
  date: string;
  createdBy: string;
  createdByContact?: string;
  method: string;
  note: string;
  status: ReviewStatus;
  proof?: {
    fileName: string;
    imageDataUrl: string;
  };
  reviewNote?: string;
};

type SharedGroup = {
  id: string;
  name: string;
  description: string;
  joinCode: string;
  currentUserRole: "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
  ownerName: string;
  role: GroupRole;
  currentUser: string;
  members: Member[];
  transactions: GroupTransaction[];
  monthlyTarget: number | null;
  contributionCycle: ContributionCycle;
  billingSchedule: GroupBillingSchedule | null;
  qris?: GroupQris | null;
  bankAccounts?: BankAccount[];
};

type TransactionFilter = "all" | FlowType;

const transactionProofTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

const formatMoney = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

function formatBillingSchedule(schedule: GroupBillingSchedule | null) {
  if (!schedule || schedule.frequency === "NONE") return "Jadwal tagihan belum diatur";
  if (schedule.frequency === "DAILY") return "Setiap hari";
  if (schedule.frequency === "MONTHLY") return `Setiap tanggal ${schedule.dayOfMonth}`;

  const weekdays = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  const days = schedule.weekdays.map((day) => weekdays[day]).join(", ");
  return schedule.frequency === "CUSTOM_WEEKLY"
    ? `Kustom · ${days}`
    : `Setiap minggu · ${days}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function getLocalDateInputValue() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

async function groupApiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    cache: "no-store",
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const payload = (await response.json().catch(() => null)) as
    | { error?: string }
    | T
    | null;
  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : "Permintaan Kas Bersama gagal. Silakan coba lagi.";
    throw new Error(message);
  }
  if (!payload) throw new Error("Respons Kas Bersama tidak valid.");
  return payload as T;
}

export function SharedCashView() {
  const [groups, setGroups] = useState<SharedGroup[]>([]);
  const [currentUser, setCurrentUser] = useState<{ name: string; email: string } | null>(null);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [page, setPage] = useState<GroupPage>("home");
  const [entryReturnPage, setEntryReturnPage] = useState<GroupPage>("group");
  const [selectedTransaction, setSelectedTransaction] = useState<GroupTransaction | null>(null);
  const [filter, setFilter] = useState<TransactionFilter>("all");
  const [notice, setNotice] = useState("");
  const [copyNotice, setCopyNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    groupApiRequest<{ groups: SharedGroup[]; currentUser: { name: string; email: string } }>(
      "/api/user/groups",
    )
      .then((result) => {
        if (!active) return;
        setGroups(result.groups);
        setCurrentUser(result.currentUser);
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Kas Bersama gagal dimuat.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeoutId = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [notice]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  const group = groups.find((candidate) => candidate.id === activeGroupId) ?? null;
  const isAdmin = group?.role === "ADMIN";
  const approvedTransactions = useMemo(
    () => group?.transactions.filter((transaction) => transaction.status === "APPROVED") ?? [],
    [group],
  );
  const pendingTransactions = useMemo(
    () => group?.transactions.filter((transaction) => transaction.status === "PENDING") ?? [],
    [group],
  );
  const visibleTransactions = useMemo(
    () =>
      (group?.transactions ?? []).filter(
        (transaction) => filter === "all" || transaction.type === filter,
      ),
    [filter, group],
  );
  const income = approvedTransactions
    .filter((transaction) => transaction.type === "income")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const expense = approvedTransactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  async function refreshGroups(preferredGroupId = activeGroupId) {
    const result = await groupApiRequest<{ groups: SharedGroup[]; currentUser: { name: string; email: string } }>(
      "/api/user/groups",
    );
    setGroups(result.groups);
    setCurrentUser(result.currentUser);
    if (preferredGroupId && result.groups.some((item) => item.id === preferredGroupId)) {
      setActiveGroupId(preferredGroupId);
    } else if (activeGroupId && !result.groups.some((item) => item.id === activeGroupId)) {
      setActiveGroupId(null);
    }
  }

  function openCreateGroup() {
    setNotice("");
    setPage("create");
  }

  function openEntryPage() {
    if (!group) {
      openCreateGroup();
      return;
    }
    setNotice("");
    setEntryReturnPage(page);
    setPage("entry");
  }

  async function getJoinPreview(code: string) {
    const result = await groupApiRequest<{ group: GroupPreview }>(
      `/api/user/groups/preview?code=${encodeURIComponent(code)}`,
    );
    return result.group;
  }

  async function createGroup(data: NewGroupData) {
    try {
      const result = await groupApiRequest<{ group: SharedGroup }>("/api/user/groups", {
        method: "POST",
        body: JSON.stringify(data),
      });
      await refreshGroups(result.group.id);
      setCopyNotice("");
      setPage("group");
      setNotice("Grup dibuat. Kode undangan siap dibagikan kepada anggota.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Grup gagal dibuat.");
    }
  }

  async function joinGroup(code: string): Promise<string | null> {
    try {
      const result = await groupApiRequest<{ groupId: string }>("/api/user/groups/join", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      await refreshGroups(result.groupId);
      setPage("home");
      setNotice("Berhasil bergabung. Catatan Anda akan menunggu konfirmasi admin grup.");
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Gagal bergabung ke grup.";
    }
  }

  function addTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!group) return;

    const targetGroupId = group.id;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const rawAmount = parseRupiahInput(String(formData.get("amount")));
    const amount = Number(rawAmount);
    const title = String(formData.get("title")).trim();
    const date = String(formData.get("date"));
    const type = String(formData.get("type")) as FlowType;
    const category = String(formData.get("category") ?? "");
    const method = String(formData.get("method"));
    const note = String(formData.get("note")).trim();
    const proofFile = formData.get("proof");

    if (!Number.isFinite(amount) || amount <= 0 || !title || !date || !category) {
      setNotice("Lengkapi judul, nominal, tanggal, dan kategori transaksi dengan benar.");
      return;
    }
    if (!isAdmin && (!(proofFile instanceof File) || proofFile.size === 0)) {
      setNotice("Lampirkan bukti pembayaran sebelum mengirim ke admin grup.");
      return;
    }

    async function saveTransaction(proof?: GroupTransaction["proof"]) {
      try {
        await groupApiRequest(`/api/user/groups/${targetGroupId}/transactions`, {
          method: "POST",
          body: JSON.stringify({
            title,
            amount: rawAmount,
            date,
            type,
            category,
            method,
            note,
            proof,
          }),
        });
        await refreshGroups(targetGroupId);
        setPage(entryReturnPage);
        setNotice(
          isAdmin
            ? "Catatan disimpan dan langsung masuk ke buku kas."
            : "Pengajuan terkirim. Saldo grup diperbarui setelah admin mengonfirmasi.",
        );
        form.reset();
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Catatan transaksi gagal disimpan.");
      }
    }

    if (proofFile instanceof File && proofFile.size > 0) {
      if (!transactionProofTypes.has(proofFile.type)) {
        setNotice("Bukti transaksi harus berupa gambar JPG, PNG, atau WEBP.");
        return;
      }
      if (proofFile.size > 5 * 1024 * 1024) {
        setNotice("Ukuran bukti transaksi maksimal 5 MB.");
        return;
      }

      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result !== "string") {
          setNotice("Bukti transaksi tidak dapat dibaca.");
          return;
        }
        await saveTransaction({ fileName: proofFile.name, imageDataUrl: reader.result });
      };
      reader.onerror = () => setNotice("Gagal membaca bukti transaksi. Coba pilih file lain.");
      reader.readAsDataURL(proofFile);
      return;
    }

    saveTransaction();
  }

  async function updateTransactionStatus(id: string, status: Exclude<ReviewStatus, "PENDING">, reviewNote: string) {
    if (!isAdmin) return;
    if (!group) return;
    try {
      await groupApiRequest(`/api/user/groups/${group.id}/transactions/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, reviewNote }),
      });
      await refreshGroups(group.id);
      setSelectedTransaction(null);
      setNotice(status === "APPROVED" ? "Catatan dikonfirmasi dan masuk ke saldo grup." : "Pengajuan ditolak.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Keputusan transaksi gagal disimpan.");
    }
  }

  async function copyInviteCode() {
    if (!group || !isAdmin) return;
    try {
      await navigator.clipboard.writeText(group.joinCode);
      setCopyNotice("Kode undangan disalin.");
    } catch {
      setCopyNotice("Salin kode secara manual; clipboard tidak tersedia di browser ini.");
    }
  }

  async function resetInviteCode() {
    if (!group || !isAdmin) return;
    if (!window.confirm("Kode lama langsung tidak berlaku. Buat kode undangan baru?")) return;
    try {
      await groupApiRequest(`/api/user/groups/${group.id}/invitation-code`, { method: "POST" });
      await refreshGroups(group.id);
      setCopyNotice("");
      setNotice("Kode undangan berhasil direset. Bagikan kode baru kepada anggota.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Kode undangan gagal direset.");
    }
  }

  async function removeGroupMember(userId: string, memberName: string) {
    if (!group || !isAdmin) return;
    if (!window.confirm(`Keluarkan ${memberName} dari grup?`)) return;
    try {
      await groupApiRequest(
        `/api/user/groups/${group.id}/members/${encodeURIComponent(userId)}`,
        { method: "DELETE" },
      );
      await refreshGroups(group.id);
      setNotice(`${memberName} dikeluarkan dari grup.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Anggota gagal dikeluarkan.");
    }
  }

  async function saveGroupSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!group || !isAdmin) return;
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("groupName")).trim();
    const description = String(formData.get("description")).trim();
    const monthlyTarget = parseRupiahInput(String(formData.get("monthlyTarget")));
    const frequency = String(formData.get("billingFrequency")) as BillingFrequency;
    let billingSchedule: GroupBillingSchedule;
    if (frequency === "NONE") {
      billingSchedule = { frequency: "NONE" };
    } else if (frequency === "DAILY") {
      billingSchedule = { frequency: "DAILY" };
    } else if (frequency === "WEEKLY" || frequency === "CUSTOM_WEEKLY") {
      billingSchedule = {
        frequency,
        weekdays: formData.getAll("billingWeekdays").map(Number),
      };
    } else if (frequency === "MONTHLY") {
      billingSchedule = {
        frequency,
        dayOfMonth: Number(formData.get("billingDayOfMonth")),
      };
    } else {
      setNotice("Pilih jadwal tagihan yang valid.");
      return;
    }
    if (!name) {
      setNotice("Nama grup wajib diisi.");
      return;
    }
    try {
      await groupApiRequest(`/api/user/groups/${group.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name,
          description,
          monthlyTarget: monthlyTarget || null,
          contributionCycle: monthlyTarget ? "monthly" : "anytime",
          billingSchedule,
        }),
      });
      await refreshGroups(group.id);
      setNotice("Informasi grup berhasil diperbarui.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Informasi grup gagal diperbarui.");
    }
  }

  async function addGroupBankAccount(data: Omit<BankAccount, "id">): Promise<string | null> {
    if (!group || !isAdmin) return "Hanya admin grup yang dapat mengatur rekening.";

    const bankName = data.bankName.trim();
    const accountNumber = data.accountNumber.trim();
    const accountHolder = data.accountHolder.trim();
    if (!bankName || !accountNumber || !accountHolder) {
      return "Lengkapi nama bank, nomor rekening, dan nama pemilik.";
    }
    if (group.bankAccounts?.some(
      (account) => account.accountNumber.replace(/\s/g, "") === accountNumber.replace(/\s/g, ""),
    )) {
      return "Nomor rekening tersebut sudah ditambahkan.";
    }

    try {
      await groupApiRequest(`/api/user/groups/${group.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          bankAccounts: [
            ...(group.bankAccounts ?? []).map(({ bankName: name, accountNumber: number, accountHolder: holder }) => ({
              bankName: name,
              accountNumber: number,
              accountHolder: holder,
            })),
            { bankName, accountNumber, accountHolder },
          ],
        }),
      });
      await refreshGroups(group.id);
      setNotice("Rekening grup berhasil ditambahkan.");
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Rekening grup gagal ditambahkan.";
    }
  }

  async function removeGroupBankAccount(id: string) {
    if (!group || !isAdmin) return;
    try {
      await groupApiRequest(`/api/user/groups/${group.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          bankAccounts: (group.bankAccounts ?? [])
            .filter((account) => account.id !== id)
            .map(({ bankName, accountNumber, accountHolder }) => ({ bankName, accountNumber, accountHolder })),
        }),
      });
      await refreshGroups(group.id);
      setNotice("Rekening grup dihapus.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Rekening grup gagal dihapus.");
    }
  }

  async function saveGroupQris(qris: GroupQris | null): Promise<boolean> {
    if (!group || !isAdmin) return false;
    try {
      await groupApiRequest(`/api/user/groups/${group.id}`, {
        method: "PATCH",
        body: JSON.stringify({ qris }),
      });
      await refreshGroups(group.id);
      setNotice(qris ? "QRIS pembayaran grup diperbarui." : "QRIS pembayaran grup dihapus.");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "QRIS grup gagal diperbarui.");
      return false;
    }
  }

  return (
    <div className="min-h-screen bg-[#fcf8f8] text-[#1c1b1b]">
      <DashboardNavigation
        active="shared"
        onAddTransaction={openEntryPage}
      />

      <div className="flex min-h-screen flex-col lg:pl-[240px]">
        <header className="sticky top-0 z-20 border-b border-[#c4c7c9] bg-[#fcf8f8]/95 backdrop-blur-md">
          <div className={`mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-10 ${
            page === "home" || page === "create" || page === "join" || page === "admin" || page === "entry"
              ? "h-16 sm:h-20"
              : "h-[68px]"
          }`}>
            {page === "home" ? (
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-black text-white lg:hidden">
                  <Icon className="size-4" name="users" />
                </span>
                <div className="min-w-0">
                  <h1 className="truncate text-2xl font-bold tracking-[-0.05em] text-[#1c1b1b] sm:text-[30px]">
                    {groups.length > 0 ? (
                      <>
                        <span className="hidden sm:inline">Daftar Kelompok Saya</span>
                        <span className="sm:hidden">Kelompok Saya</span>
                      </>
                    ) : "Kas Bersama"}
                  </h1>
                  <p className="hidden text-sm text-[#444749] sm:block">
                    {groups.length > 0
                      ? "Kelola semua kelompok kas yang Anda buat atau ikuti."
                      : "Kelola keuangan bersama dalam satu tempat."}
                  </p>
                </div>
              </div>
            ) : page === "create" ? (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    aria-label="Kembali ke Kas Bersama"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#c4c7c9] bg-white text-[#1c1b1b] hover:bg-[#f1edec]"
                    onClick={() => setPage("home")}
                    type="button"
                  >
                    <Icon className="size-[18px] rotate-180" name="arrow-right" />
                  </button>
                  <div className="min-w-0">
                    <h1 className="truncate text-2xl font-bold tracking-[-0.05em] text-[#1c1b1b] sm:text-2xl">
                      <span className="hidden sm:inline">Buat Kelompok Kas</span>
                      <span className="sm:hidden">Buat Kelompok</span>
                    </h1>
                    <p className="hidden text-sm text-[#444749] sm:block">
                      Buat ruang kas dan bagikan kode undangan agar anggota dapat bergabung.
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#a0f5c1] px-2.5 py-1 font-mono text-[11px] text-[#002111] lg:hidden">
                  Admin grup
                </span>
              </>
            ) : page === "join" ? (
              <div className="flex min-w-0 items-center gap-3">
                <button
                  aria-label="Kembali ke Kas Bersama"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#c4c7c9] bg-white text-[#1c1b1b] hover:bg-[#f1edec]"
                  onClick={() => setPage("home")}
                  type="button"
                >
                  <Icon className="size-[18px] rotate-180" name="arrow-right" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-2xl font-bold tracking-[-0.05em] text-[#1c1b1b] sm:text-2xl">
                    <span className="hidden sm:inline">Join Kelompok &amp; Anggota</span>
                    <span className="sm:hidden">Join Anggota</span>
                  </h1>
                  <p className="hidden text-sm text-[#444749] sm:block">
                    Masukkan kode undangan untuk bergabung ke pencatatan pemasukan dan pengeluaran bersama.
                  </p>
                </div>
              </div>
            ) : page === "entry" && group ? (
              <div className="flex min-w-0 items-center gap-3">
                <button
                  aria-label="Kembali ke buku kas"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#c4c7c9] bg-white text-[#1c1b1b] transition hover:bg-[#f1edec]"
                  onClick={() => setPage(entryReturnPage)}
                  type="button"
                >
                  <Icon className="size-[18px] rotate-180" name="arrow-right" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-bold tracking-[-0.05em] text-[#1c1b1b] sm:text-2xl">
                    <span className="hidden sm:inline">Catat Transaksi Kas Bersama</span>
                    <span className="sm:hidden">Catat Transaksi</span>
                  </h1>
                  <p className="truncate text-[10px] text-[#747779] sm:text-xs">
                    {group.name} · {isAdmin ? "Admin grup" : `Diverifikasi admin ${group.ownerName}`}
                  </p>
                </div>
              </div>
            ) : page === "admin" && group && isAdmin ? (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    aria-label="Kembali ke buku kas grup"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#c4c7c9] bg-white text-[#1c1b1b] transition hover:bg-[#f1edec]"
                    onClick={() => setPage("group")}
                    type="button"
                  >
                    <Icon className="size-[18px] rotate-180" name="arrow-right" />
                  </button>
                  <div className="min-w-0">
                    <h1 className="truncate text-xl font-bold tracking-[-0.05em] text-[#1c1b1b] sm:text-2xl">
                      <span className="hidden sm:inline">Pengaturan Admin · {group.name}</span>
                      <span className="sm:hidden">Admin Kas Bersama</span>
                    </h1>
                    <p className="hidden truncate text-xs text-[#747779] sm:block">
                      Kelola konfirmasi, profil, dan metode pembayaran grup.
                    </p>
                    <p className="truncate text-[10px] text-[#747779] sm:hidden">
                      {group.name} · Admin grup
                    </p>
                  </div>
                </div>
                <span className={`ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[10px] font-semibold ${
                  pendingTransactions.length
                    ? "bg-[#fff4e5] text-[#95641c]"
                    : "bg-[#e9f4ec] text-[#315d3b]"
                }`}>
                  <Icon className="size-3.5" name={pendingTransactions.length ? "calendar" : "check"} />
                  {pendingTransactions.length} perlu konfirmasi
                </span>
              </>
            ) : page === "group" && group ? (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-black text-white lg:hidden">
                    <Icon className="size-4" name="users" />
                  </span>
                  <div className="min-w-0">
                    <h1 className="truncate text-xl font-bold tracking-[-0.05em] text-[#1c1b1b] sm:text-2xl">
                      <span className="hidden sm:inline">Buku Kas · {group.name}</span>
                      <span className="sm:hidden">{group.name}</span>
                    </h1>
                    <p className="hidden text-xs text-[#747779] sm:block">
                      Kas bersama · {group.members.length} anggota
                    </p>
                  </div>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-3">
                  <div aria-label="Anggota grup" className="flex -space-x-2 lg:hidden">
                    {group.members.slice(0, 3).map((member, index) => (
                      <span
                        aria-label={member.name}
                        className={`flex size-7 items-center justify-center rounded-full border-2 border-[#fcf8f8] text-[8px] font-semibold ${
                          ["bg-[#dcece1] text-[#315d3b]", "bg-[#e9e1f3] text-[#5b4378]", "bg-[#f7e5d2] text-[#79532b]"][index % 3]
                        }`}
                        key={`${member.contact}-${index}`}
                        title={member.name}
                      >
                        {member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                      </span>
                    ))}
                    {group.members.length > 3 && (
                      <span className="flex size-7 items-center justify-center rounded-full border-2 border-[#fcf8f8] bg-[#f1edec] text-[8px] font-semibold text-[#56595b]">
                        +{group.members.length - 3}
                      </span>
                    )}
                  </div>
                  <div className="hidden items-center gap-2 lg:flex">
                    <button
                      className="inline-flex items-center gap-2 rounded-full border border-[#c4c7c9] bg-white px-3 py-2 text-[11px] font-semibold transition hover:bg-[#f1edec]"
                      onClick={() => {
                        setNotice("");
                        setPage("join");
                      }}
                      type="button"
                    >
                      <Icon className="size-4" name="users" />
                      Gabung Kelompok
                    </button>
                    <button
                      className="inline-flex items-center gap-2 rounded-full bg-black px-4 py-2 text-[11px] font-semibold text-white transition hover:bg-[#313030]"
                      onClick={openEntryPage}
                      type="button"
                    >
                      <Icon className="size-4" name="plus" />
                      Catat Transaksi
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <Link className="flex items-center gap-2 lg:hidden" href="/dashboard">
                  <span className="flex size-8 items-center justify-center rounded-full bg-black text-white">
                    <Icon className="size-4" name="arrow-up-right" />
                  </span>
                  <span className="text-lg font-bold tracking-[-0.04em]">OTW</span>
                </Link>
                <div className="hidden items-center gap-2 text-xs text-[#747779] sm:flex">
                  <Link className="hover:text-[#1c1b1b]" href="/dashboard">Ruang pribadi</Link>
                  <span>/</span>
                  <span className="font-medium text-[#1c1b1b]">Kas Bersama</span>
                </div>
                <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[#c4c7c9] bg-white px-3 py-2 text-[10px] font-medium text-[#444749]">
                  <Icon className="size-3.5" name="shield" />
                  Data tersimpan dengan aman
                </span>
              </>
            )}
          </div>
        </header>

        <main className={`mx-auto flex w-full max-w-[1500px] flex-1 ${
          page === "home" && (groups.length === 0 || isLoading)
            ? "items-center justify-center px-4 py-6 sm:px-8 lg:px-10"
            : page === "create" || page === "join"
              ? ""
            : "px-5 pb-24 pt-7 sm:px-8 sm:pt-9 lg:px-10 lg:pb-12"
        }`}>
          {page === "home" ? (
            isLoading ? (
              <div aria-live="polite" className="py-12 text-center text-sm text-[#747779]">
                Memuat kas bersama...
              </div>
            ) : groups.length > 0 ? (
              <GroupDirectory
                groups={groups}
                onCreate={openCreateGroup}
                onJoin={() => {
                  setNotice("");
                  setPage("join");
                }}
                onOpenGroup={(id) => {
                  setActiveGroupId(id);
                  setPage("group");
                }}
              />
            ) : (
              <section className="w-full" id="kas-bersama">
                <div className="mx-auto w-full max-w-[600px] rounded-xl border border-[#c4c7c9] bg-white p-6 sm:p-12">
                  <div className="flex flex-col items-center gap-4 text-center">
                    <span className="flex size-14 items-center justify-center rounded-full border border-[#c4c7c9] bg-[#f1edec] text-[#1c1b1b]">
                      <Icon className="size-6" name="users" />
                    </span>
                    <div>
                      <h2 className="text-2xl font-bold tracking-[-0.05em] text-[#1c1b1b] sm:text-[30px]">
                        Belum Ada Kelompok Kas
                      </h2>
                      <p className="mt-2 max-w-md text-sm leading-6 text-[#444749]">
                        Buat kelompok baru untuk mengundang anggota, atau join ke kelompok yang sudah ada.
                      </p>
                    </div>
                    <div className="flex w-full flex-col gap-2 pt-1 sm:flex-row sm:justify-center">
                      <button
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-black px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#313030] sm:w-auto"
                        onClick={openCreateGroup}
                        type="button"
                      >
                        <Icon className="size-[18px]" name="users" />
                        Buat Kelompok
                      </button>
                      <button
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#c4c7c9] bg-white px-5 py-3 text-sm font-semibold text-[#1c1b1b] transition hover:bg-[#f1edec] sm:w-auto"
                        onClick={() => setPage("join")}
                        type="button"
                      >
                        <Icon className="size-[18px]" name="users" />
                        Join Kelompok
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )
          ) : page === "create" ? (
            <CreateGroupPage
              owner={currentUser}
              onCreate={createGroup}
            />
          ) : page === "join" ? (
            <JoinGroupPage
              onJoin={joinGroup}
              onLookup={getJoinPreview}
            />
          ) : page === "entry" && group ? (
            <GroupEntryWorkspace
              group={group}
              isAdmin={isAdmin}
              onCancel={() => setPage(entryReturnPage)}
              onSubmit={addTransaction}
            />
          ) : page === "admin" && group && isAdmin ? (
            <GroupAdminWorkspace
              copyNotice={copyNotice}
              expense={expense}
              group={group}
              income={income}
              onAddBankAccount={addGroupBankAccount}
              onBack={() => setPage("group")}
              onCopyCode={copyInviteCode}
              onDeleteBankAccount={removeGroupBankAccount}
              onOpenTransaction={setSelectedTransaction}
              onRemoveQris={() => saveGroupQris(null)}
              onRemoveMember={removeGroupMember}
              onResetInviteCode={resetInviteCode}
              onSaveGroupSettings={saveGroupSettings}
              onSaveQris={saveGroupQris}
              pendingTransactions={pendingTransactions}
            />
          ) : group ? (
            <GroupWorkspace
              copyNotice={copyNotice}
              expense={expense}
              filter={filter}
              group={group}
              groups={groups}
              income={income}
              isAdmin={isAdmin}
              onBack={() => setPage("home")}
              onChangeFilter={setFilter}
              onCopyCode={copyInviteCode}
              onJoinGroup={() => {
                setNotice("");
                setPage("join");
              }}
              onOpenSettings={() => {
                setCopyNotice("");
                if (isAdmin) setPage("admin");
              }}
              onSelectTransaction={setSelectedTransaction}
              onSwitchGroup={(id) => {
                setActiveGroupId(id);
                setFilter("all");
                setSelectedTransaction(null);
                setCopyNotice("");
              }}
              pendingTransactions={pendingTransactions}
              transactions={visibleTransactions}
            />
          ) : null}

          {notice && (
            <div aria-live="polite" className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-xl border border-[#c4c7c9] bg-white px-4 py-3 text-xs leading-5 text-[#444749] shadow-lg sm:bottom-6" role="status">
              <div className="flex items-start gap-2">
                <Icon className="mt-0.5 size-4 shrink-0" name="layers" />
                <p>{notice}</p>
                <button aria-label="Tutup notifikasi" className="ml-auto text-[#777a71]" onClick={() => setNotice("")} type="button">
                  <Icon className="size-4" name="close" />
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {selectedTransaction && group && (
        <TransactionDetails
          balance={income - expense}
          group={group}
          isAdmin={isAdmin}
          onClose={() => setSelectedTransaction(null)}
          onReview={updateTransactionStatus}
          transaction={selectedTransaction}
        />
      )}
    </div>
  );
}

function GroupDirectory({
  groups,
  onCreate,
  onJoin,
  onOpenGroup,
}: {
  groups: SharedGroup[];
  onCreate: () => void;
  onJoin: () => void;
  onOpenGroup: (id: string) => void;
}) {
  const [roleFilter, setRoleFilter] = useState<"all" | GroupRole>("all");
  const [query, setQuery] = useState("");

  const totalMembers = groups.reduce((total, item) => total + item.members.length, 0);
  const totalBalance = groups.reduce((total, item) => {
    const approved = item.transactions.filter((transaction) => transaction.status === "APPROVED");
    return total + approved.reduce(
      (balance, transaction) =>
        balance + (transaction.type === "income" ? transaction.amount : -transaction.amount),
      0,
    );
  }, 0);
  const adminGroups = groups.filter((item) => item.role === "ADMIN").length;
  const memberGroups = groups.length - adminGroups;
  const normalizedQuery = query.trim().toLocaleLowerCase("id-ID");
  const visibleGroups = groups.filter((item) => {
    const matchesRole = roleFilter === "all" || item.role === roleFilter;
    const matchesQuery =
      !normalizedQuery ||
      [item.name, item.joinCode, item.ownerName]
        .some((value) => value.toLocaleLowerCase("id-ID").includes(normalizedQuery));
    return matchesRole && matchesQuery;
  });
  const stats: { label: string; value: string; detail: string; icon: IconName }[] = [
    {
      label: "Kelompok Saya",
      value: String(groups.length),
      detail: `${adminGroups} dibuat · ${memberGroups} diikuti`,
      icon: "layers",
    },
    {
      label: "Total Anggota",
      value: String(totalMembers),
      detail: "di seluruh kelompok kas",
      icon: "users",
    },
    {
      label: "Saldo Gabungan",
      value: formatMoney(totalBalance),
      detail: "dari catatan yang disetujui",
      icon: "wallet",
    },
  ];

  return (
    <section className="w-full" id="kas-bersama">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#747779]">
            Ruang kolaborasi
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-[-0.04em] sm:text-2xl">
            Ringkasan kas bersama
          </h2>
        </div>
        <div className="hidden gap-2 sm:flex">
          <button
            className="inline-flex items-center gap-2 rounded-full border border-[#c4c7c9] bg-white px-4 py-2.5 text-xs font-semibold transition hover:bg-[#f1edec]"
            onClick={onJoin}
            type="button"
          >
            <Icon className="size-4" name="users" />
            Join kelompok
          </button>
          <button
            className="inline-flex items-center gap-2 rounded-full bg-black px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#313030]"
            onClick={onCreate}
            type="button"
          >
            <Icon className="size-4" name="plus" />
            Buat kelompok
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3 sm:gap-4">
        {stats.map((stat, index) => (
          <article
            className={`rounded-xl border p-4 sm:p-5 ${
              index === 0
                ? "border-[#1c1b1b] bg-[#1c1b1b] text-white"
                : "border-[#e2dedd] bg-white text-[#1c1b1b]"
            }`}
            key={stat.label}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className={`text-xs ${index === 0 ? "text-white/70" : "text-[#747779]"}`}>
                  {stat.label}
                </p>
                <p className="mt-2 text-2xl font-bold tracking-[-0.05em] sm:text-[28px]">
                  {stat.value}
                </p>
              </div>
              <span className={`flex size-9 items-center justify-center rounded-full ${
                index === 0 ? "bg-white/10 text-white" : "bg-[#f1edec] text-[#444749]"
              }`}>
                <Icon className="size-[18px]" name={stat.icon} />
              </span>
            </div>
            <p className={`mt-2 text-[11px] ${index === 0 ? "text-white/60" : "text-[#747779]"}`}>
              {stat.detail}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-full border border-[#e2dedd] bg-white p-1">
          {([
            ["all", "Semua", groups.length],
            ["ADMIN", "Admin", adminGroups],
            ["MEMBER", "Anggota", memberGroups],
          ] as const).map(([value, label, count]) => (
            <button
              aria-pressed={roleFilter === value}
              className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs font-medium transition ${
                roleFilter === value
                  ? "bg-black text-white"
                  : "text-[#56595b] hover:bg-[#f1edec]"
              }`}
              key={value}
              onClick={() => setRoleFilter(value)}
              type="button"
            >
              {label}
              <span className={`text-[10px] ${roleFilter === value ? "text-white/70" : "text-[#898b8d]"}`}>
                {count}
              </span>
            </button>
          ))}
        </div>
        <label className="flex h-11 w-full items-center gap-2.5 rounded-full border border-[#c4c7c9] bg-white px-4 text-[#747779] sm:max-w-[300px]">
          <Icon className="size-[18px] shrink-0" name="search" />
          <input
            aria-label="Cari kelompok"
            className="min-w-0 flex-1 bg-transparent text-xs text-[#1c1b1b] outline-none placeholder:text-[#898b8d]"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari kelompok..."
            type="search"
            value={query}
          />
        </label>
      </div>

      {visibleGroups.length > 0 ? (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {visibleGroups.map((item) => (
            <GroupDirectoryCard group={item} key={item.id} onOpen={onOpenGroup} />
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-[#c4c7c9] bg-white px-5 py-10 text-center">
          <p className="text-sm font-semibold">Kelompok tidak ditemukan</p>
          <p className="mt-1 text-xs text-[#747779]">Coba kata kunci atau filter peran yang berbeda.</p>
          <button
            className="mt-4 rounded-full border border-[#c4c7c9] px-4 py-2 text-xs font-semibold hover:bg-[#f1edec]"
            onClick={() => {
              setQuery("");
              setRoleFilter("all");
            }}
            type="button"
          >
            Hapus filter
          </button>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:hidden">
        <button
          className="inline-flex items-center justify-center gap-2 rounded-full border border-[#c4c7c9] bg-white px-3 py-3 text-xs font-semibold"
          onClick={onJoin}
          type="button"
        >
          <Icon className="size-4" name="users" />
          Join kelompok
        </button>
        <button
          className="inline-flex items-center justify-center gap-2 rounded-full bg-black px-3 py-3 text-xs font-semibold text-white"
          onClick={onCreate}
          type="button"
        >
          <Icon className="size-4" name="plus" />
          Buat kelompok
        </button>
      </div>
    </section>
  );
}

function GroupDirectoryCard({
  group,
  onOpen,
}: {
  group: SharedGroup;
  onOpen: (id: string) => void;
}) {
  const approvedTransactions = group.transactions.filter(
    (transaction) => transaction.status === "APPROVED",
  );
  const income = approvedTransactions
    .filter((transaction) => transaction.type === "income")
    .reduce((total, transaction) => total + transaction.amount, 0);
  const expense = approvedTransactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((total, transaction) => total + transaction.amount, 0);
  const balance = income - expense;

  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-[#e2dedd] bg-white p-4 transition hover:border-[#b6b8b9] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
          group.role === "ADMIN"
            ? "bg-[#e9f4ec] text-[#315d3b]"
            : "bg-[#f1edec] text-[#56595b]"
        }`}>
          {group.role === "ADMIN" && <Icon className="size-3" name="shield" />}
          {group.role === "ADMIN" ? "Admin" : "Anggota"}
        </span>
        <span className="text-[10px] text-[#747779]">{group.members.length} anggota</span>
      </div>

      <div className="mt-4 flex min-w-0 items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#f1edec] text-[#444749]">
          <Icon className="size-5" name="users" />
        </span>
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold tracking-[-0.03em]">{group.name}</h3>
          <p className="mt-1 truncate font-mono text-[10px] tracking-wide text-[#747779]">
            {group.role === "ADMIN" ? `KODE · ${group.joinCode}` : `Dikelola ${group.ownerName}`}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex items-center">
          {group.members.slice(0, 4).map((member, index) => (
            <span
              aria-label={member.name}
              className={`-ml-1.5 flex size-7 items-center justify-center rounded-full border-2 border-white text-[9px] font-semibold first:ml-0 ${
                ["bg-[#dcece1] text-[#315d3b]", "bg-[#e9e1f3] text-[#5b4378]", "bg-[#f7e5d2] text-[#79532b]", "bg-[#dce7f1] text-[#3d5874]"][index % 4]
              }`}
              key={`${member.contact}-${index}`}
              title={member.name}
            >
              {member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
            </span>
          ))}
          {group.members.length > 4 && (
            <span className="ml-1 text-[10px] text-[#747779]">+{group.members.length - 4}</span>
          )}
        </div>
        <span className="truncate text-right text-[10px] text-[#747779]">
          Dikelola {group.ownerName}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-[#f7f5f4] p-3">
        <div className="min-w-0">
          <p className="text-[9px] text-[#747779]">Pemasukan</p>
          <p className="mt-1 truncate text-[11px] font-semibold text-[#315d3b]">{formatMoney(income)}</p>
        </div>
        <div className="min-w-0 border-x border-[#e2dedd] px-2">
          <p className="text-[9px] text-[#747779]">Pengeluaran</p>
          <p className="mt-1 truncate text-[11px] font-semibold text-[#944840]">{formatMoney(expense)}</p>
        </div>
        <div className="min-w-0">
          <p className="text-[9px] text-[#747779]">Saldo</p>
          <p className="mt-1 truncate text-[11px] font-bold text-[#1c1b1b]">{formatMoney(balance)}</p>
        </div>
      </div>

      <button
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#c4c7c9] px-4 py-2.5 text-xs font-semibold transition hover:border-[#1c1b1b] hover:bg-[#f1edec]"
        onClick={() => onOpen(group.id)}
        type="button"
      >
        Buka Buku Kas
        <Icon className="size-4" name="arrow-right" />
      </button>
    </article>
  );
}

function CreateGroupPage({
  owner: ownerProfile,
  onCreate,
}: {
  owner: { name: string; email: string } | null;
  onCreate: (data: NewGroupData) => void;
}) {
  const [groupName, setGroupName] = useState("Rumah & Harian");
  const [monthlyTarget, setMonthlyTarget] = useState(formatRupiahInput("3000000"));
  const [contributionCycle, setContributionCycle] = useState<ContributionCycle>("monthly");

  const owner: Member = {
    name: ownerProfile?.name ?? "Akun Anda",
    contact: ownerProfile?.email ?? "",
    role: "ADMIN",
  };
  const listedMembers = [owner];
  const presets = ["Rumah & Harian", "Patungan Kosan", "Liburan Akhir Tahun", "Kas Komunitas"];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = Number(parseRupiahInput(monthlyTarget));
    onCreate({
      name: groupName.trim(),
      description: "Ruang kas bersama untuk keluarga dan rekan.",
      monthlyTarget: Number.isFinite(target) && target > 0 ? target : null,
      contributionCycle,
    });
  }

  function memberRoleLabel(role: MemberRole) {
    if (role === "ADMIN") return "ADMIN";
    return role === "TREASURER" ? "BENDAHARA" : "ANGGOTA";
  }

  function memberList(compact = false) {
    return (
      <ul className="divide-y divide-[#c4c7c9]">
        {listedMembers.map((member) => (
          <li className="flex items-center justify-between gap-2 py-3" key={member.contact}>
            <div className="flex min-w-0 items-center gap-2">
              <span className={`flex shrink-0 items-center justify-center rounded-full bg-[#a0f5c1] font-semibold text-[#002111] ${
                compact ? "size-8 text-[10px]" : "size-9 text-xs"
              }`}>
                {member.name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-[#1c1b1b]">
                  {member.name}{member.role === "ADMIN" ? " (Anda)" : ""}
                </span>
                <span className="block truncate text-[11px] text-[#444749]">{member.contact}</span>
              </span>
            </div>
            <span className={`shrink-0 rounded-full px-2 py-1 font-mono text-[9px] ${
              member.role === "ADMIN"
                ? "bg-[#f1edec] text-[#1c1b1b]"
                : "border border-[#c4c7c9] bg-[#f6f3f2] text-[#444749]"
            }`}>
              {memberRoleLabel(member.role)}
            </span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <form
      className="mx-auto grid w-full max-w-[1280px] grid-cols-1 items-start gap-4 px-4 py-5 pb-24 sm:px-8 lg:grid-cols-12 lg:px-10 lg:py-8 lg:pb-10"
      onSubmit={submit}
    >
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
        <section className="flex flex-col gap-4 rounded-xl border border-[#c4c7c9] bg-white p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#1c1b1b]">1. Identitas Kelompok</h2>
            <span className="font-mono text-[10px] text-[#444749]">WAJIB</span>
          </div>
          <label className="flex flex-col gap-2" htmlFor="group-name">
            <span className="text-xs font-semibold text-[#444749]">Nama Kelompok Kas Bersama</span>
            <input
              className="auth-input"
              id="group-name"
              maxLength={60}
              onChange={(event) => setGroupName(event.target.value)}
              placeholder="Contoh: Rumah & Harian"
              required
              value={groupName}
            />
          </label>
          <div className="hidden flex-wrap gap-2 sm:flex">
            {presets.map((preset) => (
              <button
                className="rounded-full border border-[#c4c7c9] bg-[#f6f3f2] px-3 py-1.5 text-[11px] font-medium text-[#1c1b1b] transition hover:border-black"
                key={preset}
                onClick={() => setGroupName(preset)}
                type="button"
              >
                {preset}
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-4 rounded-xl border border-[#c4c7c9] bg-white p-4 sm:p-6">
          <h2 className="text-sm font-semibold text-[#1c1b1b]">2. Aturan Iuran (Opsional)</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-2" htmlFor="monthly-target">
              <span className="text-xs font-semibold text-[#444749]">Target Iuran Bulanan / Anggota (Rp)</span>
              <input
                className="auth-input"
                id="monthly-target"
                inputMode="numeric"
                onChange={(event) => setMonthlyTarget(formatRupiahInput(event.target.value))}
                placeholder="Contoh: 3.000.000"
                type="text"
                value={monthlyTarget}
              />
            </label>
            <label className="flex flex-col gap-2" htmlFor="contribution-cycle">
              <span className="text-xs font-semibold text-[#444749]">Siklus Pencatatan</span>
              <select
                className="auth-input"
                id="contribution-cycle"
                onChange={(event) => setContributionCycle(event.currentTarget.value === "anytime" ? "anytime" : "monthly")}
                value={contributionCycle}
              >
                <option value="monthly">Setiap Bulan (Tgl 1)</option>
                <option value="anytime">Bebas / Kapan Saja</option>
              </select>
            </label>
          </div>
          <div className="flex flex-col gap-3 border-t border-[#c4c7c9] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-[#444749]">
              Anda menjadi admin grup. Anggota lain bergabung sendiri menggunakan kode undangan setelah grup dibuat.
            </p>
            <button
              className="ml-auto w-full rounded-full bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#313030] sm:w-auto"
              type="submit"
            >
              Simpan &amp; Buat Kelompok
            </button>
          </div>
        </section>

        <div className="lg:hidden">
          <button className="w-full rounded-full bg-black px-6 py-3 text-sm font-semibold text-white" type="submit">
            Simpan &amp; Buat Kelompok
          </button>
        </div>
      </div>

      <aside className="hidden min-w-0 flex-col gap-4 lg:col-span-5 lg:flex">
        <article className="flex flex-col gap-4 rounded-xl bg-[#1a1c1d] p-6 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] tracking-wide text-[#c4c7c9]">ADMIN GRUP</span>
            <span className="rounded-full bg-[#a0f5c1] px-2 py-1 font-mono text-[10px] text-[#002111]">
              {listedMembers.length} Admin
            </span>
          </div>
          <h2 className="break-words text-xl font-bold tracking-[-0.04em]">
            {groupName.trim() || "Kelompok Baru"}
          </h2>
          <div className="flex items-center justify-between gap-3 rounded-lg bg-[#2a2a2a] p-4">
            <div>
              <span className="block font-mono text-[9px] text-[#c4c7c9]">KODE UNDANGAN</span>
              <span className="mt-1 block font-mono text-base font-semibold tracking-wider">Dibuat setelah disimpan</span>
            </div>
            <Icon className="size-5 text-[#84d8a6]" name="users" />
          </div>
        </article>
        <section className="rounded-xl border border-[#c4c7c9] bg-white p-5">
          <div className="mb-1 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#1c1b1b]">Pemilik Grup</h2>
          </div>
          {memberList()}
        </section>
      </aside>
    </form>
  );
}

function JoinGroupPage({
  onJoin,
  onLookup,
}: {
  onJoin: (code: string) => Promise<string | null>;
  onLookup: (code: string) => Promise<GroupPreview>;
}) {
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<GroupPreview | null>(null);
  const [error, setError] = useState("");

  async function lookupGroup(nextCode = code) {
    const normalizedCode = nextCode.trim().toUpperCase();
    setCode(normalizedCode);
    setPreview(null);
    setError("");
    try {
      setPreview(await onLookup(normalizedCode));
    } catch (lookupError) {
      setError(lookupError instanceof Error ? lookupError.message : "Kode undangan tidak ditemukan.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preview) {
      setError("Periksa kode undangan sebelum bergabung.");
      return;
    }

    const joinError = await onJoin(code);
    if (joinError) setError(joinError);
  }

  function previewCard(compact = false) {
    return (
      <article className={`flex flex-col gap-3 rounded-xl bg-[#1a1c1d] text-white ${
        compact ? "p-5" : "p-6"
      }`}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-wide text-[#c4c7c9]">KELOMPOK DITEMUKAN</span>
          <span className="rounded-full bg-[#a0f5c1] px-2 py-1 font-mono text-[10px] text-[#002111]">
            {preview ? `${preview.memberCount} Anggota` : "Belum dicek"}
          </span>
        </div>
        <h2 className={`break-words font-bold tracking-[-0.04em] ${
          compact ? "text-2xl" : "text-xl"
        }`}>
          {preview?.name ?? "Kelompok belum ditemukan"}
        </h2>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-[#2a2a2a] p-4">
          <div className="min-w-0">
            <span className="block font-mono text-[9px] text-[#c4c7c9]">
              {compact ? "KODE" : "KODE TERVERIFIKASI"}
            </span>
            <span className="mt-1 block truncate font-mono text-sm font-semibold tracking-wider">
              {preview ? preview.joinCode : "—"}
            </span>
          </div>
          <Icon className="size-5 shrink-0 text-[#84d8a6]" name="shield" />
        </div>
        {!compact && preview && (
          <p className="text-xs text-[#c4c7c9]">Dikelola oleh {preview.ownerName}</p>
        )}
      </article>
    );
  }

  return (
    <form
      className="mx-auto grid w-full max-w-[1280px] grid-cols-1 items-start gap-4 px-4 py-5 pb-24 sm:px-8 lg:grid-cols-12 lg:px-10 lg:py-8 lg:pb-10"
      onSubmit={submit}
    >
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
        <section className="flex flex-col gap-4 rounded-xl border border-[#c4c7c9] bg-white p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#1c1b1b]">1. Kode Undangan Kelompok</h2>
            <span className="font-mono text-[10px] text-[#444749]">WAJIB</span>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-[#444749]" htmlFor="join-code">
              Kode Undangan
            </label>
            <div className="flex items-center gap-2">
              <input
                autoCapitalize="characters"
                className="auth-input min-w-0 flex-1 font-mono uppercase"
                id="join-code"
                onChange={(event) => {
                  setCode(event.target.value.toUpperCase());
                  setPreview(null);
                  setError("");
                }}
                placeholder="Contoh: KSK-A1B2C3D4E5"
                required
                value={code}
              />
              <button
                className="shrink-0 rounded-full border border-black bg-white px-4 py-3 text-xs font-semibold text-black transition hover:bg-[#f6f3f2]"
                onClick={() => lookupGroup()}
                type="button"
              >
                Cek Kode
              </button>
            </div>
          </div>
          {error && <p aria-live="polite" className="text-xs text-[#ba1a1a]" role="alert">{error}</p>}
        </section>

        <div className="lg:hidden">{previewCard(true)}</div>

        <section className="flex flex-col gap-4 rounded-xl border border-[#c4c7c9] bg-white p-4 sm:p-6">
          <div className="rounded-xl bg-[#f6f3f2] p-4">
            <p className="text-xs font-semibold text-[#1c1b1b]">Bergabung sendiri dengan kode undangan</p>
            <p className="mt-1 text-[11px] leading-5 text-[#747779]">
              Minta kode dari admin grup, lalu gunakan akun OTW terverifikasi Anda untuk bergabung.
            </p>
          </div>
          <div className="flex justify-end border-t border-[#c4c7c9] pt-4">
            <button
              className="w-full rounded-full bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#313030] sm:w-auto"
              type="submit"
            >
              Gabung ke Kelompok
            </button>
          </div>
        </section>
      </div>

      <aside className="hidden min-w-0 flex-col gap-4 lg:col-span-5 lg:flex">
        {previewCard()}
      </aside>
    </form>
  );
}

function GroupWorkspace({
  copyNotice,
  expense,
  filter,
  group,
  groups,
  income,
  isAdmin,
  onBack,
  onChangeFilter,
  onCopyCode,
  onJoinGroup,
  onOpenSettings,
  onSelectTransaction,
  onSwitchGroup,
  pendingTransactions,
  transactions,
}: {
  copyNotice: string;
  expense: number;
  filter: TransactionFilter;
  group: SharedGroup;
  groups: SharedGroup[];
  income: number;
  isAdmin: boolean;
  onBack: () => void;
  onChangeFilter: (filter: TransactionFilter) => void;
  onCopyCode: () => void;
  onJoinGroup: () => void;
  onOpenSettings: () => void;
  onSelectTransaction: (transaction: GroupTransaction) => void;
  onSwitchGroup: (id: string) => void;
  pendingTransactions: GroupTransaction[];
  transactions: GroupTransaction[];
}) {
  const balance = income - expense;
  const currentMonth = getJakartaDateParts(new Date()).isoDate.slice(0, 7);
  const memberContributions = group.members.map((member) => {
    const memberTransactions = group.transactions.filter(
      (transaction) =>
        transaction.status === "APPROVED" &&
        transaction.date.startsWith(currentMonth) &&
        transaction.createdByContact === member.contact,
    );
    const memberIncome = memberTransactions
      .filter((transaction) => transaction.type === "income")
      .reduce((total, transaction) => total + transaction.amount, 0);
    const memberExpense = memberTransactions
      .filter((transaction) => transaction.type === "expense")
      .reduce((total, transaction) => total + transaction.amount, 0);
    const target = group.monthlyTarget;
    const remaining = target === null ? null : Math.max(0, target - memberIncome);

    return { member, memberIncome, memberExpense, remaining };
  });

  return (
    <section id="kas-bersama" className="scroll-mt-24">
      <div className="flex flex-col gap-3">
        <div aria-label="Pilih buku kas grup" className="flex items-center gap-2 overflow-x-auto pb-1">
          {groups.map((item) => (
            <button
              aria-pressed={group.id === item.id}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[11px] font-semibold transition ${
                group.id === item.id
                  ? "bg-black text-white"
                  : "border border-[#c4c7c9] bg-white text-[#56595b] hover:bg-[#f1edec]"
              }`}
              key={item.id}
              onClick={() => onSwitchGroup(item.id)}
              type="button"
            >
              {item.name}
              <span className={`text-[9px] ${group.id === item.id ? "text-white/70" : "text-[#898b8d]"}`}>
                {item.members.length} anggota
              </span>
            </button>
          ))}
          <button
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-dashed border-[#9b9d9e] bg-white px-3.5 py-2 text-[11px] font-semibold text-[#444749] transition hover:border-black lg:hidden"
            onClick={onJoinGroup}
            type="button"
          >
            <Icon className="size-3.5" name="plus" />
            Gabung grup
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            className="inline-flex items-center gap-2 rounded-full border border-[#c4c7c9] bg-white px-3.5 py-2 text-[11px] font-semibold transition hover:bg-[#f1edec]"
            onClick={onBack}
            type="button"
          >
            <Icon className="size-3.5 rotate-180" name="arrow-right" />
            Daftar Kelompok
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] ${
              isAdmin ? "bg-[#e9f4ec] text-[#315d3b]" : "bg-[#f1edec] text-[#56595b]"
            }`}>
              {isAdmin ? "Admin Grup" : "Anggota"}
            </span>
            {isAdmin && (
              <button
                className="inline-flex items-center gap-1.5 rounded-full border border-[#c4c7c9] bg-white px-3 py-2 text-[10px] font-semibold transition hover:bg-[#f1edec]"
                onClick={onOpenSettings}
                type="button"
              >
                <Icon className="size-3.5" name="settings" />
                Pengaturan Admin
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="text-xs leading-5 text-[#747779]">{group.description}</p>
          <p className="text-[10px] text-[#85877f]">
            {group.monthlyTarget !== null
              ? `Target iuran bulanan ${formatMoney(group.monthlyTarget)} per anggota · ${formatBillingSchedule(group.billingSchedule)}`
              : `Dikelola ${group.ownerName} · catatan anggota perlu konfirmasi admin`}
          </p>
        </div>
      </div>

      {isAdmin && (
        <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-[#dfe8df] bg-[#f1f6ef] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#54765a]">Kode undangan grup</p>
            <p className="mt-1 font-mono text-lg font-semibold tracking-[0.08em] text-[#214d31]">{group.joinCode}</p>
            <p className="mt-1 text-[10px] text-[#718173]">Bagikan kode ini agar anggota dapat bergabung.</p>
            {copyNotice && <p aria-live="polite" className="mt-1 text-[10px] font-medium text-[#0d6c44]">{copyNotice}</p>}
          </div>
          <button
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#cbdacb] bg-white px-4 py-2.5 text-xs font-semibold text-[#225c3c] transition hover:border-[#0d6c44] sm:self-auto"
            onClick={onCopyCode}
            type="button"
          >
            Salin kode undangan
          </button>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="col-span-2 xl:col-span-1">
          <GroupSummary
            accent="dark"
            icon="users"
            label="Saldo kas bersama"
            value={formatMoney(balance)}
            caption="Tersedia dari catatan yang disetujui."
          />
        </div>
        <GroupSummary
          accent="green"
          icon="arrow-down-left"
          label="Iuran masuk"
          value={`+${formatMoney(income)}`}
          caption={`${group.transactions.filter((transaction) => transaction.status === "APPROVED" && transaction.type === "income").length} catatan disetujui`}
        />
        <GroupSummary
          accent="red"
          icon="arrow-up-right"
          label="Belanja keluar"
          value={`−${formatMoney(expense)}`}
          caption={`${group.transactions.filter((transaction) => transaction.status === "APPROVED" && transaction.type === "expense").length} pengeluaran disetujui`}
        />
        <div className="col-span-2 xl:col-span-1">
          <GroupSummary
            icon="users"
            label="Anggota grup"
            value={`${group.members.length} orang`}
            caption={`Pemilik grup: ${group.ownerName}`}
          />
        </div>
      </div>

      <section className="mt-4 rounded-2xl border border-[#e7e4dd] bg-white p-4 sm:p-5">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold tracking-[-0.03em]">Status Iuran Anggota</h2>
            <p className="mt-1 text-[10px] leading-4 text-[#85877f]">
              {group.monthlyTarget !== null
                ? `Target ${formatMoney(group.monthlyTarget)} per anggota`
                : "Setoran dan pengeluaran berdasarkan catatan yang disetujui"}
            </p>
          </div>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f1edec] text-[#444749]">
            <Icon className="size-4" name="users" />
          </span>
        </header>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {memberContributions.map(({ member, memberExpense, memberIncome, remaining }) => (
            <article className="rounded-xl border border-[#efede8] p-3.5 sm:p-4" key={member.contact}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f0f3ed] text-[10px] font-semibold text-[#45694c]">
                    {member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-[#3d403a]">{member.name}</span>
                    <span className="mt-0.5 block text-[9px] uppercase tracking-[0.08em] text-[#85877f]">
                      {member.role === "OWNER"
                        ? "Pemilik grup"
                        : member.role === "ADMIN"
                          ? "Admin grup"
                          : member.role === "VIEWER"
                            ? "Lihat saja"
                            : member.role === "TREASURER"
                              ? "Bendahara"
                              : "Anggota"}
                    </span>
                  </span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-semibold ${
                  remaining === null
                    ? "bg-[#f1edec] text-[#56595b]"
                    : remaining === 0
                      ? "bg-[#e9f4ec] text-[#315d3b]"
                      : "bg-[#fff4e5] text-[#95641c]"
                }`}>
                  {remaining === null
                    ? "Iuran fleksibel"
                    : remaining === 0
                      ? "Target terpenuhi"
                      : `Kurang ${formatMoney(remaining)}`}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#efede8] pt-3">
                <div>
                  <p className="text-[9px] text-[#85877f]">Setor masuk</p>
                  <p className="mt-1 text-[11px] font-semibold tabular-nums text-[#0d6c44]">
                    +{formatMoney(memberIncome)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] text-[#85877f]">Bayar keluar</p>
                  <p className="mt-1 text-[11px] font-semibold tabular-nums text-[#ba3b2e]">
                    −{formatMoney(memberExpense)}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-4 grid min-w-0 gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-[#e7e4dd] bg-white">
          <div className="flex flex-col justify-between gap-4 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-base font-semibold tracking-[-0.03em]">Riwayat Catatan Bersama</h2>
              <p className="mt-1 text-xs text-[#85877f]">Pilih catatan untuk melihat detail dan statusnya.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                className="inline-flex items-center justify-center rounded-full border border-[#c4c7c9] bg-white px-3 py-2 text-[10px] font-semibold text-[#363934] transition hover:bg-[#f1edec]"
                href={`/api/user/groups/${group.id}/export`}
              >
                Ekspor Excel
              </a>
              <div aria-label="Filter catatan grup" className="flex w-fit rounded-full border border-[#e8e5de] bg-[#f8f7f4] p-1">
                {([
                  ["all", "Semua"],
                  ["income", "Masuk"],
                  ["expense", "Keluar"],
                ] as const).map(([value, label]) => (
                  <button
                    aria-pressed={filter === value}
                    className={`rounded-full px-3 py-1.5 text-[10px] font-semibold transition ${
                      filter === value ? "bg-white text-[#191a18] shadow-sm" : "text-[#777a71] hover:text-[#191a18]"
                    }`}
                    key={value}
                    onClick={() => onChangeFilter(value)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="divide-y divide-[#efede8] border-t border-[#efede8] sm:hidden">
            {transactions.length ? transactions.map((transaction) => (
              <button
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#faf9f6]"
                key={transaction.id}
                onClick={() => onSelectTransaction(transaction)}
                type="button"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-[#363934]">{transaction.title}</span>
                  <span className="mt-1 block truncate text-[10px] text-[#85877f]">
                    {transaction.category} · Oleh {transaction.createdBy} · {formatDate(transaction.date)}
                  </span>
                  <span className="mt-1.5 block"><StatusBadge status={transaction.status} /></span>
                </span>
                <span className={`shrink-0 text-right text-xs font-semibold tabular-nums ${
                  transaction.type === "income" ? "text-[#0d6c44]" : "text-[#ba3b2e]"
                }`}>
                  {transaction.type === "income" ? "+" : "−"}{formatMoney(transaction.amount)}
                </span>
              </button>
            )) : (
              <p className="px-4 py-8 text-center text-xs text-[#85877f]">Belum ada catatan kas bersama.</p>
            )}
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[670px] border-collapse text-left">
              <thead>
                <tr className="border-y border-[#efede8] bg-[#faf9f6] text-[9px] font-semibold uppercase tracking-[0.12em] text-[#999b94]">
                  <th className="px-5 py-3.5">Tanggal</th>
                  <th className="px-3 py-3.5">Catatan</th>
                  <th className="px-3 py-3.5">Dicatat oleh</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length ? transactions.map((transaction) => (
                  <tr className="border-b border-[#f0eee9] last:border-0" key={transaction.id}>
                    <td className="whitespace-nowrap px-5 py-4 text-[11px] text-[#777a71]">{formatDate(transaction.date)}</td>
                    <td className="px-3 py-4">
                      <button className="text-left text-xs font-medium text-[#363934] hover:text-[#0d6c44]" onClick={() => onSelectTransaction(transaction)} type="button">
                        {transaction.title}
                      </button>
                      <p className="mt-1 text-[10px] text-[#90928a]">
                        {transaction.type === "income" ? "Kas masuk" : "Kas keluar"} · {transaction.category}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-[11px] text-[#777a71]">{transaction.createdBy}</td>
                    <td className="px-3 py-4"><StatusBadge status={transaction.status} /></td>
                    <td className={`whitespace-nowrap px-5 py-4 text-right text-xs font-semibold tabular-nums ${
                      transaction.type === "income" ? "text-[#0d6c44]" : "text-[#363934]"
                    }`}>
                      {transaction.type === "income" ? "+" : "−"}{formatMoney(transaction.amount)}
                    </td>
                  </tr>
                )) : (
                  <tr><td className="px-5 py-10 text-center text-sm text-[#85877f]" colSpan={5}>Belum ada catatan kas bersama.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-[#efede8] px-5 py-3.5 text-[10px] text-[#85877f] sm:px-6">
            Catatan menunggu persetujuan tidak memengaruhi saldo.
          </div>
        </section>

        <div className="min-w-0 space-y-4">
          <section className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold tracking-[-0.03em]">Anggota grup</h2>
                <p className="mt-1 text-xs text-[#85877f]">{group.members.length} anggota terdaftar</p>
              </div>
              {isAdmin && <span className="rounded-full bg-[#f2f5ee] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#0d6c44]">Admin</span>}
            </div>
            <div className="mt-5 space-y-3">
              {group.members.map((member) => (
                <div className="flex items-center gap-3" key={member.contact}>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f0f3ed] text-xs font-semibold text-[#45694c]">
                    {member.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-[#3d403a]">
                      {member.name}{member.name === group.currentUser ? " · Anda" : ""}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-[#92948c]">{member.contact}</span>
                    {member.note && <span className="mt-0.5 block truncate text-[10px] text-[#92948c]">{member.note}</span>}
                  </span>
                  <span className={`text-[9px] font-semibold uppercase tracking-[0.08em] ${
                    member.role === "OWNER" || member.role === "ADMIN" ? "text-[#0d6c44]" : "text-[#85877f]"
                  }`}>
                    {member.role === "OWNER"
                      ? "Pemilik grup"
                      : member.role === "ADMIN"
                        ? "Admin grup"
                        : member.role === "VIEWER"
                          ? "Lihat saja"
                          : member.role === "TREASURER"
                            ? "Bendahara"
                            : "Anggota"}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold tracking-[-0.03em]">
                  {isAdmin ? "Perlu konfirmasi" : "Menunggu admin"}
                </h2>
                <p className="mt-1 text-xs text-[#85877f]">
                  {isAdmin ? `${pendingTransactions.length} pengajuan anggota` : `Dikonfirmasi oleh ${group.ownerName}`}
                </p>
              </div>
              <span className="flex size-8 items-center justify-center rounded-full bg-[#fff4e5] text-[#9b691e]">
                <Icon className="size-4" name="calendar" />
              </span>
            </div>
            {pendingTransactions.length ? (
              <div className="mt-4 space-y-2.5">
                {pendingTransactions.slice(0, 3).map((transaction) => (
                  <button
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#efede8] p-3 text-left transition hover:border-[#d9d6ce]"
                    key={transaction.id}
                    onClick={() => onSelectTransaction(transaction)}
                    type="button"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-[#454841]">{transaction.title}</span>
                      <span className="mt-1 block truncate text-[10px] text-[#8b8d85]">
                        {transaction.category} · {transaction.createdBy}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold tabular-nums">{formatMoney(transaction.amount)}</span>
                  </button>
                ))}
                <p className="text-[10px] leading-4 text-[#85877f]">
                  {isAdmin ? "Buka detail untuk mengonfirmasi atau menolak." : "Saldo akan diperbarui setelah admin menyetujui."}
                </p>
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-[#faf9f6] px-3 py-4 text-xs leading-5 text-[#85877f]">
                Belum ada pengajuan yang menunggu konfirmasi.
              </p>
            )}
          </section>

          {!isAdmin && (
            <div className="rounded-2xl border border-[#e8e2d4] bg-[#faf6eb] p-4">
              <p className="text-xs font-semibold text-[#685a38]">Alur konfirmasi</p>
              <p className="mt-1 text-[11px] leading-5 text-[#81734f]">
                Catatan yang Anda kirim berstatus menunggu dan belum mengubah saldo kas grup sampai disetujui admin.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function GroupAdminWorkspace({
  copyNotice,
  expense,
  group,
  income,
  onAddBankAccount,
  onBack,
  onCopyCode,
  onDeleteBankAccount,
  onOpenTransaction,
  onRemoveQris,
  onRemoveMember,
  onResetInviteCode,
  onSaveGroupSettings,
  onSaveQris,
  pendingTransactions,
}: {
  copyNotice: string;
  expense: number;
  group: SharedGroup;
  income: number;
  onAddBankAccount: (account: Omit<BankAccount, "id">) => Promise<string | null>;
  onBack: () => void;
  onCopyCode: () => void;
  onDeleteBankAccount: (id: string) => void;
  onOpenTransaction: (transaction: GroupTransaction) => void;
  onRemoveQris: () => Promise<boolean>;
  onRemoveMember: (userId: string, memberName: string) => void;
  onResetInviteCode: () => void;
  onSaveGroupSettings: (event: FormEvent<HTMLFormElement>) => void;
  onSaveQris: (qris: GroupQris | null) => Promise<boolean>;
  pendingTransactions: GroupTransaction[];
}) {
  const [qrisDraft, setQrisDraft] = useState<GroupQris | null>(null);
  const [qrisError, setQrisError] = useState("");
  const [accountError, setAccountError] = useState("");
  const [billingFrequency, setBillingFrequency] = useState<BillingFrequency>(
    group.billingSchedule?.frequency ?? "NONE",
  );
  const [billingWeekdays, setBillingWeekdays] = useState(
    group.billingSchedule && "weekdays" in group.billingSchedule
      ? group.billingSchedule.weekdays
      : [],
  );
  const [billingDayOfMonth, setBillingDayOfMonth] = useState(
    group.billingSchedule && "dayOfMonth" in group.billingSchedule
      ? String(group.billingSchedule.dayOfMonth)
      : "1",
  );
  const balance = income - expense;
  const pendingTotal = pendingTransactions.reduce((sum, transaction) => sum + transaction.amount, 0);

  function readQrisFile(file?: File) {
    if (!file) return;
    if (!transactionProofTypes.has(file.type)) {
      setQrisError("Gunakan file JPG, PNG, atau WEBP untuk QRIS.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setQrisError("Ukuran gambar maksimal 5 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setQrisError("Gambar QRIS tidak dapat dibaca.");
        return;
      }
      setQrisDraft({ fileName: file.name, imageDataUrl: reader.result });
      setQrisError("");
    };
    reader.onerror = () => setQrisError("Gagal membaca gambar QRIS. Coba pilih file lain.");
    reader.readAsDataURL(file);
  }

  async function addBankAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const error = await onAddBankAccount({
      bankName: String(formData.get("bankName")),
      accountNumber: String(formData.get("accountNumber")),
      accountHolder: String(formData.get("accountHolder")),
    });
    setAccountError(error ?? "");
    if (!error) form.reset();
  }

  return (
    <section className="min-w-0 flex-1 space-y-5">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0d6c44]">Pengelolaan grup</p>
          <h2 className="mt-1 truncate text-xl font-semibold tracking-[-0.05em] text-[#1c1b1b]">{group.name}</h2>
          <p className="mt-1 text-xs leading-5 text-[#777a71]">
            Kelola pengajuan, metode pembayaran, dan informasi kas bersama.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#c4c7c9] px-4 py-2.5 text-xs font-semibold transition hover:bg-[#f1edec]"
            onClick={onBack}
            type="button"
          >
            <Icon className="size-3.5 rotate-180" name="arrow-right" />
            Buku kas
          </button>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#191a18] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0d6c44]"
            onClick={onCopyCode}
            type="button"
          >
            <Icon className="size-3.5" name="users" />
            Salin kode undangan
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <GroupSummary
          accent="dark"
          caption="Pemasukan disetujui dikurangi pengeluaran."
          icon="users"
          label="Saldo kas"
          value={formatMoney(balance)}
        />
        <GroupSummary
          caption={`${pendingTransactions.length} catatan menunggu keputusan admin.`}
          icon="calendar"
          label="Menunggu konfirmasi"
          value={formatMoney(pendingTotal)}
        />
        <GroupSummary
          accent="green"
          caption={`${group.transactions.filter((item) => item.status === "APPROVED" && item.type === "income").length} catatan disetujui`}
          icon="arrow-down-left"
          label="Total pemasukan"
          value={formatMoney(income)}
        />
        <GroupSummary
          accent="red"
          caption={`${group.transactions.filter((item) => item.status === "APPROVED" && item.type === "expense").length} catatan disetujui`}
          icon="arrow-up-right"
          label="Total pengeluaran"
          value={formatMoney(expense)}
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#e7e4dd] bg-white">
        <div className="flex items-start justify-between gap-3 border-b border-[#efede8] px-5 py-5 sm:px-6">
          <div>
            <h3 className="text-base font-semibold tracking-[-0.03em]">Konfirmasi transaksi</h3>
            <p className="mt-1 text-xs text-[#85877f]">Tinjau detail sebelum menyetujui atau menolak catatan anggota.</p>
          </div>
          <span className="shrink-0 rounded-full bg-[#fff4e5] px-3 py-1.5 text-[10px] font-semibold text-[#95641c]">
            {pendingTransactions.length} menunggu
          </span>
        </div>
        {pendingTransactions.length ? (
          <div className="divide-y divide-[#efede8]">
            {pendingTransactions.map((transaction) => (
              <button
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#faf9f6] sm:px-6"
                key={transaction.id}
                onClick={() => onOpenTransaction(transaction)}
                type="button"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[#363934]">{transaction.title}</span>
                  <span className="mt-1 block truncate text-[11px] text-[#85877f]">
                    {transaction.category} · {transaction.createdBy} · {formatDate(transaction.date)} · {transaction.method}
                  </span>
                  {transaction.note && (
                    <span className="mt-1 block truncate text-[10px] text-[#9a9c95]">{transaction.note}</span>
                  )}
                </span>
                <span className="shrink-0 text-right">
                  <span className={`block text-sm font-semibold tabular-nums ${
                    transaction.type === "income" ? "text-[#0d6c44]" : "text-[#ba3b2e]"
                  }`}>
                    {transaction.type === "income" ? "+" : "−"}{formatMoney(transaction.amount)}
                  </span>
                  <span className="mt-1 block text-[10px] font-medium text-[#0d6c44]">Lihat detail</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-[#85877f]">
            Tidak ada transaksi yang menunggu konfirmasi.
          </p>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
          <div>
            <h3 className="text-base font-semibold tracking-[-0.03em]">QRIS pembayaran grup</h3>
            <p className="mt-1 text-xs leading-5 text-[#85877f]">Unggah gambar QRIS yang dapat digunakan anggota untuk pembayaran.</p>
          </div>
          {qrisDraft ? (
            <div className="mt-4">
              <p className="mb-3 text-xs font-semibold text-[#0d6c44]">Pratinjau QRIS baru · belum disimpan</p>
              <GroupQrisPreview groupName={group.name} qris={qrisDraft} />
            </div>
          ) : group.qris ? (
            <div className="mt-4">
              <GroupQrisPreview groupName={group.name} qris={group.qris} />
            </div>
          ) : (
            <div className="mt-4 flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-[#d9d6ce] bg-[#faf9f6] p-5 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-white text-[#747779]">
                <Icon className="size-5" name="wallet" />
              </span>
              <p className="mt-2 text-xs font-semibold text-[#555850]">QRIS belum ditambahkan</p>
              <p className="mt-1 text-[10px] text-[#85877f]">Gunakan JPG, PNG, atau WEBP, maksimal 5 MB.</p>
            </div>
          )}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-[#c4c7c9] px-4 py-2.5 text-xs font-semibold transition hover:bg-[#f1edec]">
              Pilih gambar QRIS
              <input
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => readQrisFile(event.currentTarget.files?.[0])}
                type="file"
              />
            </label>
            <button
              className="rounded-xl bg-[#191a18] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0d6c44] disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!qrisDraft}
              onClick={async () => {
                if (!qrisDraft) return;
                if (await onSaveQris(qrisDraft)) setQrisDraft(null);
              }}
              type="button"
            >
              Simpan QRIS
            </button>
            {group.qris && (
              <button
                className="rounded-xl border border-[#f1c8c0] px-4 py-2.5 text-xs font-semibold text-[#ad493a] transition hover:bg-[#fff0ed]"
                onClick={async () => { await onRemoveQris(); }}
                type="button"
              >
                Hapus QRIS
              </button>
            )}
          </div>
          {qrisDraft && (
            <p className="mt-2 text-[10px] leading-5 text-[#747779]">
              QRIS anggota tetap memakai gambar lama sampai perubahan ini disimpan.
            </p>
          )}
          {qrisError && <p className="mt-2 text-[10px] text-[#ba3b2e]">{qrisError}</p>}
        </section>

        <section className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
          <div>
            <h3 className="text-base font-semibold tracking-[-0.03em]">Rekening grup</h3>
            <p className="mt-1 text-xs leading-5 text-[#85877f]">Tambahkan rekening resmi untuk menerima dana kas bersama.</p>
          </div>
          {group.bankAccounts?.length ? (
            <div className="mt-4 space-y-2">
              {group.bankAccounts.map((account) => (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#efede8] p-3.5" key={account.id}>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#3d403a]">{account.bankName}</p>
                    <p className="mt-1 truncate font-mono text-[11px] text-[#555850]">{account.accountNumber}</p>
                    <p className="mt-1 truncate text-[10px] text-[#85877f]">a.n. {account.accountHolder}</p>
                  </div>
                  <button
                    aria-label={`Hapus rekening ${account.bankName}`}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full text-[#ba3b2e] transition hover:bg-[#fff0ed]"
                    onClick={() => onDeleteBankAccount(account.id)}
                    type="button"
                  >
                    <Icon className="size-4" name="close" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-[#faf9f6] px-4 py-5 text-center text-xs text-[#85877f]">
              Belum ada rekening grup.
            </p>
          )}
          <form className="mt-4 space-y-3 border-t border-[#efede8] pt-4" onSubmit={addBankAccount}>
            <p className="text-xs font-semibold text-[#555850]">Tambah rekening</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-semibold text-[#777a71]">Nama bank</span>
                <input className="auth-input" maxLength={60} name="bankName" placeholder="Contoh: Bank" required />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-semibold text-[#777a71]">Nomor rekening</span>
                <input
                  className="auth-input"
                  inputMode="numeric"
                  maxLength={40}
                  name="accountNumber"
                  pattern="[0-9]{4,40}"
                  placeholder="Contoh: 001234567890"
                  required
                  title="Masukkan 4–40 digit nomor rekening."
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-[10px] font-semibold text-[#777a71]">Nama pemilik rekening</span>
              <input className="auth-input" maxLength={100} name="accountHolder" placeholder="Nama sesuai rekening" required />
            </label>
            {accountError && <p className="text-[10px] text-[#ba3b2e]">{accountError}</p>}
            <button className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#c4c7c9] px-4 py-2.5 text-xs font-semibold transition hover:bg-[#f1edec] sm:w-auto" type="submit">
              <Icon className="size-3.5" name="plus" />
              Tambahkan rekening
            </button>
          </form>
        </section>
      </div>

      <section className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold tracking-[-0.03em]">Anggota Kas Bersama</h3>
            <p className="mt-1 text-xs text-[#85877f]">{group.members.length} anggota; anggota baru bergabung memakai kode undangan.</p>
          </div>
          <span className="rounded-full bg-[#f2f5ee] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#0d6c44]">
            {group.currentUserRole === "OWNER" ? "Pemilik" : "Admin"}
          </span>
        </div>
        <div className="mt-4 divide-y divide-[#efede8]">
          {group.members.map((member) => {
            const canRemove = Boolean(
              member.userId &&
              !member.isCurrentUser &&
              member.role !== "OWNER" &&
              (group.currentUserRole === "OWNER" || member.role === "MEMBER"),
            );
            const roleLabel =
              member.role === "OWNER"
                ? "Pemilik grup"
                : member.role === "ADMIN"
                  ? "Admin grup"
                  : member.role === "VIEWER"
                    ? "Lihat saja"
                    : "Anggota";

            return (
              <div className="flex items-center gap-3 py-3" key={member.userId ?? member.contact}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#f0f3ed] text-xs font-semibold text-[#45694c]">
                  {member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-[#3d403a]">
                    {member.name}{member.isCurrentUser ? " · Anda" : ""}
                  </span>
                  <span className="mt-0.5 block truncate text-[10px] text-[#85877f]">{member.contact}</span>
                  <span className="mt-0.5 block text-[9px] text-[#92948c]">
                    {roleLabel}{member.joinedAt ? ` · Bergabung ${formatDate(member.joinedAt.slice(0, 10))}` : ""}
                  </span>
                </span>
                {canRemove && member.userId && (
                  <button
                    aria-label={`Keluarkan ${member.name} dari grup`}
                    className="shrink-0 rounded-full border border-[#f1c8c0] px-3 py-2 text-[10px] font-semibold text-[#ad493a] transition hover:bg-[#fff0ed]"
                    onClick={() => onRemoveMember(member.userId!, member.name)}
                    type="button"
                  >
                    Keluarkan
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
        <div>
          <h3 className="text-base font-semibold tracking-[-0.03em]">Profil grup dan undangan</h3>
          <p className="mt-1 text-xs leading-5 text-[#85877f]">Perbarui informasi yang dilihat semua anggota.</p>
        </div>
        <form className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" onSubmit={onSaveGroupSettings}>
          <label className="block">
            <span className="mb-1.5 block text-[10px] font-semibold text-[#777a71]">Nama grup</span>
            <input className="auth-input" defaultValue={group.name} maxLength={60} name="groupName" required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[10px] font-semibold text-[#777a71]">Deskripsi</span>
            <input className="auth-input" defaultValue={group.description} maxLength={500} name="description" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[10px] font-semibold text-[#777a71]">Target iuran bulanan / anggota (Rp)</span>
            <input
              className="auth-input"
              defaultValue={formatRupiahInput(String(group.monthlyTarget ?? ""))}
              inputMode="numeric"
              name="monthlyTarget"
              placeholder="Contoh: 300.000"
              type="text"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[10px] font-semibold text-[#777a71]">Jadwal tagihan</span>
            <select
              className="auth-input"
              name="billingFrequency"
              onChange={(event) => setBillingFrequency(event.currentTarget.value as BillingFrequency)}
              value={billingFrequency}
            >
              <option value="NONE">Tidak ada pengingat</option>
              <option value="DAILY">Setiap hari</option>
              <option value="WEEKLY">Mingguan</option>
              <option value="MONTHLY">Bulanan</option>
              <option value="CUSTOM_WEEKLY">Kustom · 2–3 kali seminggu</option>
            </select>
          </label>
          {billingFrequency === "WEEKLY" && (
            <label className="block">
              <span className="mb-1.5 block text-[10px] font-semibold text-[#777a71]">Hari tagihan mingguan</span>
              <select
                className="auth-input"
                name="billingWeekdays"
                onChange={(event) => setBillingWeekdays([Number(event.currentTarget.value)])}
                value={billingWeekdays[0] ?? 1}
              >
                {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].map((day, index) => (
                  <option key={day} value={index + 1}>{day}</option>
                ))}
              </select>
            </label>
          )}
          {billingFrequency === "CUSTOM_WEEKLY" && (
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-[10px] font-semibold text-[#777a71]">Pilih 2–3 hari tagihan</legend>
              <div className="flex flex-wrap gap-2">
                {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].map((day, index) => {
                  const weekday = index + 1;
                  return (
                    <label className="inline-flex items-center gap-1.5 rounded-full border border-[#e7e4dd] px-3 py-2 text-[10px] text-[#444749]" key={day}>
                      <input
                        checked={billingWeekdays.includes(weekday)}
                        name="billingWeekdays"
                        onChange={(event) => {
                          const checked = event.currentTarget.checked;
                          setBillingWeekdays((current) =>
                            checked
                              ? [...current, weekday].sort((a, b) => a - b)
                              : current.filter((value) => value !== weekday),
                          );
                        }}
                        type="checkbox"
                        value={weekday}
                      />
                      {day}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {billingFrequency === "MONTHLY" && (
            <label className="block">
              <span className="mb-1.5 block text-[10px] font-semibold text-[#777a71]">Tanggal tagihan bulanan</span>
              <input
                className="auth-input"
                max="31"
                min="1"
                name="billingDayOfMonth"
                onChange={(event) => setBillingDayOfMonth(event.currentTarget.value)}
                type="number"
                value={billingDayOfMonth}
              />
            </label>
          )}
          <button className="self-end rounded-xl bg-[#191a18] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#0d6c44]" type="submit">
            Simpan profil
          </button>
        </form>
        <p className="mt-3 text-[10px] leading-5 text-[#85877f]">
          Email pengingat dikirim pada hari tagihan hanya kepada anggota yang setoran disetujuinya bulan ini belum mencapai target. Target tetap dihitung per bulan; tanggal 29–31 menyesuaikan hari terakhir bulan.
        </p>
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-[#dfe8df] bg-[#f1f6ef] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#54765a]">Kode undangan aktif</p>
            <p className="mt-1 font-mono text-sm font-semibold tracking-[0.08em] text-[#214d31]">{group.joinCode}</p>
            {copyNotice && <p aria-live="polite" className="mt-1 text-[10px] text-[#0d6c44]">{copyNotice}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className="rounded-full border border-[#cbdacb] bg-white px-4 py-2 text-[10px] font-semibold text-[#225c3c] transition hover:border-[#0d6c44]"
              onClick={onCopyCode}
              type="button"
            >
              Salin kode
            </button>
            <button
              className="rounded-full border border-[#f1c8c0] bg-white px-4 py-2 text-[10px] font-semibold text-[#ad493a] transition hover:bg-[#fff0ed]"
              onClick={onResetInviteCode}
              type="button"
            >
              Reset kode
            </button>
          </div>
        </div>
      </section>
    </section>
  );
}

function GroupSummary({
  accent = "neutral",
  caption,
  icon,
  label,
  value,
}: {
  accent?: "neutral" | "green" | "red" | "dark";
  caption: string;
  icon: IconName;
  label: string;
  value: string;
}) {
  const color =
    accent === "green"
      ? "text-[#0d6c44]"
      : accent === "red"
        ? "text-[#ba3b2e]"
        : accent === "dark"
          ? "text-white"
          : "text-[#252723]";

  return (
    <article className={`rounded-2xl border p-5 ${
      accent === "dark" ? "border-[#1a1c1d] bg-[#1a1c1d]" : "border-[#e7e4dd] bg-white"
    }`}>
      <div className="flex items-center justify-between">
        <p className={`text-[10px] font-semibold uppercase tracking-[0.13em] ${
          accent === "dark" ? "text-white/65" : "text-[#898b83]"
        }`}>{label}</p>
        <span className={`flex size-8 items-center justify-center rounded-full ${
          accent === "dark" ? "bg-white/10 text-white" : "bg-[#f5f3ed] text-[#73766f]"
        }`}>
          <Icon className="size-4" name={icon} />
        </span>
      </div>
      <p className={`mt-4 text-xl font-semibold tracking-[-0.05em] tabular-nums ${color}`}>{value}</p>
      <p className={`mt-2 text-[10px] leading-4 ${
        accent === "dark" ? "text-white/65" : "text-[#85877f]"
      }`}>{caption}</p>
    </article>
  );
}

function StatusBadge({ status }: { status: ReviewStatus }) {
  const styles = {
    PENDING: "bg-[#fff4e5] text-[#95641c]",
    APPROVED: "bg-[#edf5ee] text-[#0d6c44]",
    REJECTED: "bg-[#fff0ed] text-[#ad493a]",
  } satisfies Record<ReviewStatus, string>;
  const labels = {
    PENDING: "Menunggu",
    APPROVED: "Disetujui",
    REJECTED: "Ditolak",
  } satisfies Record<ReviewStatus, string>;

  return (
    <span className={`inline-flex rounded-full px-2 py-1 text-[9px] font-semibold ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

function GroupEntryWorkspace({
  group,
  isAdmin,
  onCancel,
  onSubmit,
}: {
  group: SharedGroup;
  isAdmin: boolean;
  onCancel: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [type, setType] = useState<FlowType>("income");
  const [amount, setAmount] = useState("");
  const [proof, setProof] = useState<GroupTransaction["proof"] | null>(null);
  const [proofError, setProofError] = useState("");
  const { categories: availableCategories, error: categoryStorageError } =
    useTransactionCategories(type);

  function handleProofChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) {
      setProof(null);
      setProofError("");
      return;
    }

    if (!transactionProofTypes.has(file.type)) {
      setProof(null);
      setProofError("Gunakan foto dalam format JPG, PNG, atau WEBP.");
      event.currentTarget.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProof(null);
      setProofError("Ukuran foto maksimal 5 MB.");
      event.currentTarget.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setProofError("Foto tidak dapat dibaca. Coba pilih file lain.");
        return;
      }
      setProof({ fileName: file.name, imageDataUrl: reader.result });
      setProofError("");
    };
    reader.onerror = () => setProofError("Foto tidak dapat dibaca. Coba pilih file lain.");
    reader.readAsDataURL(file);
  }

  const paymentMethods = [
    ...(group.qris ? ["QRIS Kas Bersama"] : []),
    ...(group.bankAccounts ?? []).map(
      (account) => `Transfer ${account.bankName} (${account.accountNumber})`,
    ),
    "Tunai",
  ];

  return (
    <section className="min-w-0 flex-1">
      <div className="mx-auto w-full max-w-[1280px] space-y-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0d6c44]">
            Kas bersama · {group.name}
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-[-0.04em] text-[#1c1b1b] sm:hidden">
            Catat transaksi
          </h2>
        </div>

        <div className="grid min-w-0 gap-4 xl:grid-cols-[1.35fr_0.85fr] xl:gap-5">
          <form className="min-w-0 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6" onSubmit={onSubmit}>
            <div className="space-y-5">
              <fieldset>
                <legend className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#747779]">
                  Jenis transaksi
                </legend>
                <input name="type" type="hidden" value={type} />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    aria-pressed={type === "income"}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-[11px] font-semibold transition sm:text-xs ${
                      type === "income"
                        ? "bg-[#191a18] text-white"
                        : "border border-[#c4c7c9] bg-[#f6f3f2] text-[#444749] hover:bg-[#f1edec]"
                    }`}
                    onClick={() => setType("income")}
                    type="button"
                  >
                    <Icon className="size-4" name="arrow-down-left" />
                    Kas Masuk (Iuran)
                  </button>
                  <button
                    aria-pressed={type === "expense"}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-[11px] font-semibold transition sm:text-xs ${
                      type === "expense"
                        ? "bg-[#191a18] text-white"
                        : "border border-[#c4c7c9] bg-[#f6f3f2] text-[#444749] hover:bg-[#f1edec]"
                    }`}
                    onClick={() => setType("expense")}
                    type="button"
                  >
                    <Icon className="size-4" name="arrow-up-right" />
                    Kas Keluar (Belanja)
                  </button>
                </div>
              </fieldset>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-semibold text-[#747779]">Nominal (Rp)</span>
                  <input
                    autoFocus
                    className="auth-input font-semibold tabular-nums"
                    inputMode="numeric"
                    name="amount"
                    onChange={(event) => setAmount(formatRupiahInput(event.currentTarget.value))}
                    placeholder="Contoh: 125.000"
                    required
                    type="text"
                    value={amount}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-semibold text-[#747779]">Tanggal transaksi</span>
                  <input className="auth-input" defaultValue={getLocalDateInputValue()} name="date" required type="date" />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-semibold text-[#747779]">Judul / keperluan</span>
                  <input
                    className="auth-input"
                    maxLength={100}
                    name="title"
                    placeholder={type === "income" ? "Contoh: Setoran iuran bulanan" : "Contoh: Belanja kebutuhan grup"}
                    required
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-semibold text-[#747779]">Metode pembayaran</span>
                  <select className="auth-input" defaultValue={paymentMethods[0]} name="method">
                    {paymentMethods.map((method) => <option key={method}>{method}</option>)}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-[10px] font-semibold text-[#747779]">Kategori</span>
                <select
                  className="auth-input"
                  defaultValue={availableCategories[0]}
                  key={type}
                  name="category"
                  required
                >
                  {availableCategories.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </label>
              {categoryStorageError && (
                <p className="text-[10px] leading-4 text-[#ba3b2e]" role="alert">
                  {categoryStorageError}
                </p>
              )}

              <label className="block">
                <span className="mb-1.5 block text-[10px] font-semibold text-[#747779]">
                  Catatan {isAdmin ? "untuk grup" : "untuk admin grup"}
                </span>
                <textarea
                  className="auth-input min-h-20 resize-y"
                  maxLength={500}
                  name="note"
                  placeholder="Tambahkan keterangan transaksi (opsional)"
                  rows={3}
                />
              </label>

              <section className="border-t border-[#e5e2e1] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#1c1b1b]">Bukti pembayaran / struk</h3>
                    <p className="mt-1 text-[10px] text-[#747779]">
                      {isAdmin ? "Opsional untuk catatan admin." : "Wajib dilampirkan agar admin dapat memverifikasi."}
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-full border border-[#c4c7c9] px-3.5 py-2 text-[10px] font-semibold text-[#444749] transition hover:bg-[#f1edec]">
                    {proof ? "Ganti foto" : "Pilih foto"}
                    <input
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      name="proof"
                      onChange={handleProofChange}
                      type="file"
                    />
                  </label>
                </div>
                {proof ? (
                  <div className="mt-3 flex min-w-0 items-center gap-3 rounded-xl border border-[#c4c7c9] bg-[#f6f3f2] p-2.5">
                    <Image
                      alt="Pratinjau bukti transaksi"
                      className="size-16 shrink-0 rounded-lg border border-[#c4c7c9] bg-white object-cover"
                      height={64}
                      src={proof.imageDataUrl}
                      unoptimized
                      width={64}
                    />
                    <div className="min-w-0">
                      <span className="inline-flex rounded-full bg-[#a0f5c1] px-2 py-1 text-[8px] font-semibold uppercase tracking-[0.08em] text-[#002111]">
                        Foto siap dikirim
                      </span>
                      <p className="mt-1 truncate text-[10px] font-medium text-[#1c1b1b]">{proof.fileName}</p>
                      <p className="mt-0.5 text-[9px] text-[#747779]">Akan ditampilkan kepada admin grup.</p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex min-h-16 items-center justify-center rounded-xl border border-dashed border-[#c4c7c9] bg-[#f6f3f2] px-3 text-center text-[10px] text-[#747779]">
                    Belum ada foto yang dipilih · JPG, PNG, atau WEBP maksimal 5 MB
                  </div>
                )}
                {proofError && <p className="mt-2 text-[10px] text-[#ba3b2e]">{proofError}</p>}
              </section>

              <div className="flex flex-col-reverse gap-2 border-t border-[#e5e2e1] pt-4 sm:flex-row sm:justify-end">
                <button
                  className="rounded-full border border-[#c4c7c9] px-5 py-3 text-xs font-semibold text-[#444749] transition hover:bg-[#f1edec]"
                  onClick={onCancel}
                  type="button"
                >
                  Batal
                </button>
                <button className="rounded-full bg-[#191a18] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#0d6c44]" type="submit">
                  {isAdmin ? "Simpan ke Buku Kas" : "Kirim ke Admin Grup"}
                </button>
              </div>
            </div>
          </form>

          <aside className="min-w-0 space-y-4">
            <section className="rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6">
              <div>
                <h3 className="text-sm font-semibold text-[#1c1b1b]">Tujuan pembayaran grup</h3>
                <p className="mt-1 text-[10px] leading-4 text-[#747779]">
                  {isAdmin
                    ? "Referensi QRIS dan rekening yang telah disiapkan untuk anggota grup."
                    : "Lakukan pembayaran ke tujuan berikut sebelum mengirimkan bukti transaksi."}
                </p>
              </div>

              {group.qris ? (
                <div className="mt-4">
                  <GroupQrisPreview groupName={group.name} qris={group.qris} />
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-[#c4c7c9] bg-[#f6f3f2] px-4 py-5 text-center text-[10px] leading-4 text-[#747779]">
                  QRIS grup belum tersedia.
                </p>
              )}

              <div className="mt-4 space-y-2">
                <p className="text-[10px] font-semibold text-[#444749]">Rekening transfer</p>
                {group.bankAccounts?.length ? group.bankAccounts.map((account) => (
                  <div className="rounded-xl border border-[#e5e2e1] p-3" key={account.id}>
                    <p className="text-[10px] font-semibold text-[#1c1b1b]">{account.bankName}</p>
                    <p className="mt-1 font-mono text-xs font-medium text-[#444749]">{account.accountNumber}</p>
                    <p className="mt-1 text-[9px] text-[#747779]">a.n. {account.accountHolder}</p>
                  </div>
                )) : (
                  <p className="rounded-xl bg-[#f6f3f2] px-3 py-3 text-[10px] text-[#747779]">
                    Belum ada rekening grup.
                  </p>
                )}
              </div>
              <p className="mt-4 rounded-lg bg-[#f1edec] p-3 text-[9px] leading-4 text-[#56595b]">
                {isAdmin
                  ? "Catatan yang Anda simpan langsung masuk ke buku kas grup."
                  : `Pengajuan dan bukti pembayaran akan diperiksa oleh admin ${group.ownerName}.`}
              </p>
            </section>
          </aside>
        </div>
      </div>
    </section>
  );
}

function TransactionDetails({
  balance,
  group,
  isAdmin,
  onClose,
  onReview,
  transaction,
}: {
  balance: number;
  group: SharedGroup;
  isAdmin: boolean;
  onClose: () => void;
  onReview: (id: string, status: Exclude<ReviewStatus, "PENDING">, reviewNote: string) => void;
  transaction: GroupTransaction;
}) {
  const [reviewNote, setReviewNote] = useState(transaction.reviewNote ?? "");
  const [proofExpanded, setProofExpanded] = useState(false);
  const pending = transaction.status === "PENDING";
  const projectedBalance = balance + (transaction.type === "income" ? transaction.amount : -transaction.amount);
  const transactionId = `TRX-${transaction.id.slice(0, 8).toUpperCase()}`;
  const isApproved = transaction.status === "APPROVED";

  function review(status: Exclude<ReviewStatus, "PENDING">) {
    onReview(transaction.id, status, reviewNote.trim());
  }

  return (
    <div className="fixed inset-0 z-[60] flex justify-center bg-[#161713]/55 backdrop-blur-[2px] sm:p-5">
      <section
        aria-labelledby="transaction-detail-title"
        aria-modal="true"
        className="relative flex h-full w-full max-w-[1180px] flex-col overflow-y-auto bg-[#fcf8f8] shadow-2xl sm:rounded-2xl"
        role="dialog"
      >
        <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between gap-3 border-b border-[#c4c7c9] bg-[#fcf8f8]/95 px-4 backdrop-blur-md sm:min-h-20 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              aria-label="Kembali ke antrean verifikasi"
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#c4c7c9] bg-white text-[#1c1b1b] transition hover:bg-[#f1edec]"
              onClick={onClose}
              type="button"
            >
              <Icon className="size-4 rotate-180" name="arrow-right" />
            </button>
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <h2 className="truncate text-sm font-bold tracking-[-0.03em] text-[#1c1b1b] sm:text-lg" id="transaction-detail-title">
                  <span className="hidden sm:inline">Detail Konfirmasi Keuangan</span>
                  <span className="sm:hidden">Detail Konfirmasi</span>
                </h2>
                <StatusBadge status={transaction.status} />
              </div>
              <p className="truncate font-mono text-[9px] text-[#747779] sm:text-[10px]">
                {transactionId} · {group.name.toUpperCase()}
              </p>
            </div>
          </div>
          {isAdmin && pending ? (
            <div className="hidden shrink-0 items-center gap-2 sm:flex">
              <button
                className="inline-flex items-center gap-1.5 rounded-full border border-[#f1c8c0] px-4 py-2.5 text-xs font-semibold text-[#ad493a] transition hover:bg-[#fff0ed]"
                onClick={() => review("REJECTED")}
                type="button"
              >
                <Icon className="size-3.5" name="close" />
                Tolak
              </button>
              <button
                className="inline-flex items-center gap-1.5 rounded-full bg-[#191a18] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0d6c44]"
                onClick={() => review("APPROVED")}
                type="button"
              >
                <Icon className="size-3.5" name="check" />
                Konfirmasi
              </button>
            </div>
          ) : (
            <button
              aria-label="Tutup detail"
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#c4c7c9] bg-white text-[#747779] transition hover:bg-[#f1edec]"
              onClick={onClose}
              type="button"
            >
              <Icon className="size-4" name="close" />
            </button>
          )}
        </header>

        <main className="mx-auto grid w-full max-w-[1180px] flex-1 content-start gap-4 p-4 pb-6 sm:gap-5 sm:p-7 lg:grid-cols-2 lg:items-start">
          <div className="space-y-4 sm:space-y-5">
            <article className="rounded-2xl bg-[#1a1c1d] p-5 text-white sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-white/65 sm:text-[10px]">
                  {transaction.type === "income" ? "Kas masuk" : "Kas keluar"} · {transaction.title}
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-semibold ${
                  transaction.type === "income" ? "bg-[#a0f5c1] text-[#002111]" : "bg-[#ffdad6] text-[#93000a]"
                }`}>
                  {transaction.type === "income" ? "Masuk" : "Keluar"}
                </span>
              </div>
              <p className={`mt-4 text-3xl font-bold tracking-[-0.06em] tabular-nums sm:text-4xl ${
                transaction.type === "income" ? "text-[#84d8a6]" : "text-[#ffb4ab]"
              }`}>
                {transaction.type === "income" ? "+" : "−"}{formatMoney(transaction.amount)}
              </p>
              <p className="mt-2 text-[11px] text-white/65">{formatDate(transaction.date)} · {transaction.method}</p>
            </article>

            <article className="rounded-2xl border border-[#c4c7c9] bg-white p-5 sm:p-6">
              <h3 className="text-sm font-semibold text-[#1c1b1b]">Rincian pengajuan</h3>
              <div className="mt-4 flex items-center gap-3 border-b border-[#e5e2e1] pb-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#e9f4ec] text-xs font-bold text-[#315d3b]">
                  {transaction.createdBy.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-[#1c1b1b]">{transaction.createdBy}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-[#747779]">
                    Pengaju · {group.name}
                  </span>
                </span>
              </div>
              <dl className="mt-4 space-y-3">
                <DetailItem label="Metode pembayaran" value={transaction.method} />
                <DetailItem label="Kategori" value={transaction.category} />
                <DetailItem label="Tanggal transaksi" value={formatDate(transaction.date)} />
                {pending ? (
                  <div className="flex items-start justify-between gap-3 border-t border-[#e5e2e1] pt-3">
                    <dt className="text-[10px] leading-5 text-[#747779]">Dampak jika disetujui</dt>
                    <dd className="text-right text-[10px] font-semibold leading-5 tabular-nums text-[#0d6c44] sm:text-xs">
                      {formatMoney(balance)} <span aria-hidden="true">→</span> {formatMoney(projectedBalance)}
                    </dd>
                  </div>
                ) : (
                  <DetailItem label="Status verifikasi" value={isApproved ? "Sudah dikonfirmasi" : "Pengajuan ditolak"} />
                )}
                <div className="border-t border-[#e5e2e1] pt-3">
                  <dt className="text-[10px] text-[#747779]">Catatan anggota</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-xs leading-5 text-[#1c1b1b]">
                    {transaction.note || "Tidak ada catatan tambahan."}
                  </dd>
                </div>
                {transaction.reviewNote && !pending && (
                  <div className="border-t border-[#e5e2e1] pt-3">
                    <dt className="text-[10px] text-[#747779]">Catatan admin</dt>
                    <dd className="mt-1 whitespace-pre-wrap text-xs leading-5 text-[#1c1b1b]">{transaction.reviewNote}</dd>
                  </div>
                )}
              </dl>
              {isAdmin && pending ? (
                <label className="mt-4 block border-t border-[#e5e2e1] pt-4">
                  <span className="mb-1.5 block text-[10px] font-semibold text-[#747779]">Catatan admin (opsional)</span>
                  <textarea
                    className="auth-input min-h-20 resize-y text-xs"
                    maxLength={500}
                    onChange={(event) => setReviewNote(event.target.value)}
                    placeholder="Tambahkan catatan verifikasi atau alasan penolakan..."
                    value={reviewNote}
                  />
                </label>
              ) : null}
            </article>
          </div>

          <article className="rounded-2xl border border-[#c4c7c9] bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#1c1b1b]">Bukti foto pembayaran</h3>
                <p className="mt-1 text-[10px] leading-4 text-[#747779]">
                  {transaction.proof ? `Dilampirkan oleh ${transaction.createdBy}` : "Tidak ada bukti foto yang dilampirkan."}
                </p>
              </div>
              {transaction.proof && (
                <span className="shrink-0 rounded-full bg-[#e9f4ec] px-2.5 py-1 text-[9px] font-semibold text-[#315d3b]">
                  TERLAMPIR
                </span>
              )}
            </div>
            {transaction.proof ? (
              <>
                <button
                  aria-label="Perbesar bukti pembayaran"
                  className="mt-4 flex w-full items-center justify-center overflow-hidden rounded-xl border border-[#c4c7c9] bg-[#f6f3f2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
                  onClick={() => setProofExpanded(true)}
                  type="button"
                >
                  <Image
                    alt={`Bukti pembayaran ${transaction.title}`}
                    className="h-64 w-full object-contain sm:h-[25rem]"
                    height={700}
                    src={transaction.proof.imageDataUrl}
                    unoptimized
                    width={1000}
                  />
                </button>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="max-w-full truncate font-mono text-[9px] text-[#747779]">
                    {transaction.proof.fileName} · {formatDate(transaction.date)}
                  </span>
                  <button
                    className="rounded-full border border-[#c4c7c9] px-3 py-1.5 text-[10px] font-semibold text-[#444749] transition hover:bg-[#f1edec]"
                    onClick={() => setProofExpanded(true)}
                    type="button"
                  >
                    Perbesar foto
                  </button>
                </div>
              </>
            ) : (
              <div className="mt-4 flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c7c9] bg-[#f6f3f2] px-5 text-center sm:min-h-[25rem]">
                <span className="flex size-11 items-center justify-center rounded-full bg-white text-[#747779]">
                  <Icon className="size-5" name="layers" />
                </span>
                <p className="mt-3 text-xs font-semibold text-[#444749]">Belum ada bukti pembayaran</p>
                <p className="mt-1 max-w-xs text-[10px] leading-4 text-[#747779]">
                  Anggota dapat melampirkan foto bukti saat mengirim catatan transaksi.
                </p>
              </div>
            )}
          </article>

          {isAdmin && pending ? (
            <div className="sticky bottom-0 z-10 -mx-4 mt-1 grid grid-cols-2 gap-2 border-t border-[#c4c7c9] bg-[#fcf8f8]/95 p-4 backdrop-blur sm:hidden">
              <button
                className="rounded-full border border-[#f1c8c0] bg-white px-4 py-3 text-xs font-semibold text-[#ad493a] transition hover:bg-[#fff0ed]"
                onClick={() => review("REJECTED")}
                type="button"
              >
                Tolak
              </button>
              <button
                className="rounded-full bg-[#191a18] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#0d6c44]"
                onClick={() => review("APPROVED")}
                type="button"
              >
                Konfirmasi
              </button>
            </div>
          ) : !isAdmin && pending ? (
            <p className="rounded-xl bg-[#fff4e5] px-4 py-3 text-[11px] leading-5 text-[#8b682d] lg:col-span-2">
              Catatan ini belum menambah saldo. Admin grup akan meninjau pengajuan.
            </p>
          ) : null}
        </main>
      </section>
      {proofExpanded && transaction.proof && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#161713]/85 p-4 sm:p-8"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setProofExpanded(false);
          }}
          role="dialog"
          aria-label="Pratinjau bukti pembayaran"
          aria-modal="true"
        >
          <div className="flex max-h-full w-full max-w-4xl flex-col rounded-2xl bg-white p-3 sm:p-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="min-w-0 truncate text-xs font-semibold text-[#1c1b1b]">{transaction.proof.fileName}</p>
              <button
                aria-label="Tutup pratinjau bukti pembayaran"
                className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#c4c7c9] text-[#747779] transition hover:bg-[#f1edec]"
                onClick={() => setProofExpanded(false)}
                type="button"
              >
                <Icon className="size-4" name="close" />
              </button>
            </div>
            <Image
              alt={`Bukti pembayaran ${transaction.title} ukuran penuh`}
              className="min-h-0 w-full flex-1 rounded-lg object-contain"
              height={1200}
              src={transaction.proof.imageDataUrl}
              unoptimized
              width={1600}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function GroupQrisPreview({
  groupName,
  qris,
}: {
  groupName: string;
  qris: GroupQris;
}) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setExpanded(false);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [expanded]);

  return (
    <>
      <article className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#e7e4dd] bg-white shadow-sm">
        <div className="border-b border-[#e7e4dd] bg-gradient-to-r from-[#f1f7f2] to-[#faf9f6] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#0d6c44]">
                Pembayaran digital
              </p>
              <h4 className="mt-1 truncate text-sm font-semibold tracking-[-0.02em] text-[#1c1b1b]">
                Kas bersama · {groupName}
              </h4>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d7e7d9] bg-white px-2.5 py-1.5 text-[9px] font-semibold text-[#315d3b]">
              <Icon className="size-3.5" name="wallet" />
              QRIS
            </span>
          </div>
          <p className="mt-2 text-[10px] leading-4 text-[#747779]">
            Pindai dengan mobile banking atau dompet digital yang mendukung QRIS.
          </p>
        </div>

        <div className="flex flex-col items-center bg-[#faf9f6] px-4 py-5">
          <div className="rounded-2xl border border-[#e7e4dd] bg-white p-2.5 shadow-sm">
            <button
              aria-label={`Perbesar QRIS pembayaran ${groupName}`}
              className="cursor-zoom-in rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              onClick={() => setExpanded(true)}
              type="button"
            >
              <Image
                alt={`QRIS pembayaran ${groupName}`}
                className="size-52 rounded-xl object-contain sm:size-56"
                height={224}
                src={qris.imageDataUrl}
                unoptimized
                width={224}
              />
            </button>
          </div>
          <p className="mt-2 text-[9px] text-[#747779]">Pilih gambar untuk melihat lebih besar</p>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#efede8] px-4 py-3">
          <div className="min-w-0">
            <p className="text-[9px] font-medium text-[#85877f]">Berkas QRIS</p>
            <p className="truncate text-[10px] font-medium text-[#444749]" title={qris.fileName}>
              {qris.fileName}
            </p>
          </div>
          <a
            aria-label={`Unduh QRIS pembayaran ${groupName}`}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#191a18] px-3.5 py-2.5 text-[10px] font-semibold text-white transition hover:bg-[#0d6c44] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
            download={qris.fileName}
            href={qris.imageDataUrl}
          >
            <Icon className="size-4" name="download" />
            Unduh QRIS
          </a>
        </div>
      </article>
      {expanded && (
        <div
          aria-label="Pratinjau QRIS pembayaran"
          aria-modal="true"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#161713]/85 p-4 sm:p-8"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setExpanded(false);
          }}
          role="dialog"
        >
          <div className="flex max-h-full w-full max-w-3xl flex-col rounded-2xl bg-white p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#1c1b1b]">QRIS pembayaran {groupName}</p>
                <p className="truncate text-[10px] text-[#747779]">{qris.fileName}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  aria-label={`Unduh QRIS pembayaran ${groupName}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#191a18] px-3 py-2.5 text-[10px] font-semibold text-white transition hover:bg-[#0d6c44]"
                  download={qris.fileName}
                  href={qris.imageDataUrl}
                >
                  <Icon className="size-4" name="download" />
                  <span className="hidden sm:inline">Unduh QRIS</span>
                </a>
                <button
                  aria-label="Tutup pratinjau QRIS"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#c4c7c9] text-[#747779] transition hover:bg-[#f1edec]"
                  onClick={() => setExpanded(false)}
                  type="button"
                >
                  <Icon className="size-4" name="close" />
                </button>
              </div>
            </div>
            <div className="flex min-h-0 items-center justify-center overflow-hidden rounded-xl border border-[#e7e4dd] bg-[#f6f7f3] p-2 sm:p-4">
              <Image
                alt={`QRIS pembayaran ${groupName} ukuran penuh`}
                className="max-h-[75vh] w-full rounded-lg object-contain"
                height={1200}
                src={qris.imageDataUrl}
                unoptimized
                width={1200}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] text-[#92948c]">{label}</dt>
      <dd className="mt-1 font-medium leading-5 text-[#41443e]">{value}</dd>
    </div>
  );
}
