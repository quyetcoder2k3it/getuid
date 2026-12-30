"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import {
  Alert,
  App as AntdApp,
  Badge,
  Button,
  Card,
  Col,
  Collapse,
  ConfigProvider,
  Descriptions,
  Empty,
  Flex,
  Input,
  Layout,
  Popconfirm,
  Row,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  theme,
} from "antd";
import type { TableColumnsType } from "antd";
import viVN from "antd/locale/vi_VN";
import {
  AimOutlined,
  ApiOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  ClearOutlined,
  CloseCircleOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownloadOutlined,
  ExportOutlined,
  FacebookFilled,
  GlobalOutlined,
  HistoryOutlined,
  LinkOutlined,
  LockFilled,
  MobileOutlined,
  MoonOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
  SnippetsOutlined,
  SunOutlined,
  TeamOutlined,
  ThunderboltFilled,
  ThunderboltOutlined,
  UnorderedListOutlined,
  YoutubeFilled,
} from "@ant-design/icons";
import type {
  ExtractionMethod,
  FbEntityType,
  FbUidResult,
} from "@/lib/fb-uid";
import ApiDocsTab from "@/components/ApiDocsTab";

const { Header, Content, Footer } = Layout;
const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const HISTORY_STORAGE_KEY = "fb_uid_history_v1";
const MAX_HISTORY_ITEMS = 100;
const EMPTY_HISTORY: HistoryItem[] = [];

interface HistoryItem {
  id: string;
  uid: string;
  input: string;
  name?: string;
  type: FbEntityType;
  profileUrl: string;
  createdAt: string;
}

let cachedRawHistory: string | null = null;
let cachedParsedHistory: HistoryItem[] = EMPTY_HISTORY;
const historyListeners = new Set<() => void>();

function subscribeHistory(callback: () => void) {
  historyListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === HISTORY_STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    historyListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getHistorySnapshot(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw === cachedRawHistory) return cachedParsedHistory;
    cachedRawHistory = raw;
    if (!raw) {
      cachedParsedHistory = EMPTY_HISTORY;
    } else {
      const parsed = JSON.parse(raw);
      cachedParsedHistory = Array.isArray(parsed) ? parsed : EMPTY_HISTORY;
    }
    return cachedParsedHistory;
  } catch {
    return EMPTY_HISTORY;
  }
}

function getHistoryServerSnapshot(): HistoryItem[] {
  return EMPTY_HISTORY;
}

function writeHistoryStore(items: HistoryItem[]) {
  try {
    if (items.length === 0) {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
      cachedRawHistory = null;
      cachedParsedHistory = EMPTY_HISTORY;
    } else {
      const serialized = JSON.stringify(items);
      localStorage.setItem(HISTORY_STORAGE_KEY, serialized);
      cachedRawHistory = serialized;
      cachedParsedHistory = items;
    }
  } catch {
    // Ignore storage quota errors
  }
  historyListeners.forEach((listener) => listener());
}

const TYPE_META: Record<FbEntityType, { label: string; color: string }> = {
  profile: { label: "Trang cá nhân", color: "blue" },
  page: { label: "Fanpage", color: "purple" },
  group: { label: "Nhóm (Group)", color: "cyan" },
  post: { label: "Bài viết", color: "orange" },
  photo: { label: "Ảnh", color: "gold" },
  video: { label: "Video / Reel", color: "magenta" },
  event: { label: "Sự kiện", color: "green" },
  unknown: { label: "Khác", color: "default" },
};

const METHOD_LABEL: Record<ExtractionMethod, string> = {
  direct_id: "UID trực tiếp",
  url_parse: "Trích xuất trực tiếp từ URL",
  redirect_parse: "Phân tích chuyển hướng",
  html_parse: "Phân tích trang công khai",
};

const SAMPLE_LINKS = [
  {
    label: "profile.php?id=4",
    value: "https://www.facebook.com/profile.php?id=4",
  },
  {
    label: "facebook.com/zuck",
    value: "https://www.facebook.com/zuck",
  },
  {
    label: "groups/123456789012345",
    value: "https://www.facebook.com/groups/123456789012345",
  },
  {
    label: "fb.com/100001234567890",
    value: "https://fb.com/100001234567890",
  },
];

function GetUidWorkspace({
  isDark,
  onToggleTheme,
}: {
  isDark: boolean;
  onToggleTheme: () => void;
}) {
  const { message } = AntdApp.useApp();
  const { token } = theme.useToken();

  // Single lookup state
  const [singleInput, setSingleInput] = useState("");
  const [singleLoading, setSingleLoading] = useState(false);
  const [singleResult, setSingleResult] = useState<FbUidResult | null>(null);

  // Batch lookup state
  const [batchInput, setBatchInput] = useState("");
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchResults, setBatchResults] = useState<FbUidResult[]>([]);

  // History state (synced with localStorage via useSyncExternalStore)
  const history = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getHistoryServerSnapshot
  );
  const [historySearch, setHistorySearch] = useState("");

  const saveToHistory = (items: FbUidResult[]) => {
    const valid = items.filter((r) => r.success && r.uid);
    if (valid.length === 0) return;

    const prev = getHistorySnapshot();
    const now = new Date().toISOString();
    const newEntries: HistoryItem[] = valid.map((r) => ({
      id: `${r.uid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      uid: r.uid!,
      input: r.input,
      name: r.name,
      type: r.type ?? "unknown",
      profileUrl: r.profileUrl ?? `https://fb.com/${r.uid}`,
      createdAt: now,
    }));

    // Deduplicate by UID (keep latest)
    const seen = new Set<string>();
    const merged: HistoryItem[] = [];
    for (const entry of [...newEntries, ...prev]) {
      if (!seen.has(entry.uid)) {
        seen.add(entry.uid);
        merged.push(entry);
      }
      if (merged.length >= MAX_HISTORY_ITEMS) break;
    }

    writeHistoryStore(merged);
  };

  const copyText = async (text: string, label = "UID") => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(`Đã sao chép ${label}!`);
    } catch {
      message.error("Không thể truy cập clipboard.");
    }
  };

  const pasteInto = async (setter: (val: string) => void) => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setter(text.trim());
        message.success("Đã dán nội dung từ clipboard.");
      } else {
        message.info("Clipboard đang trống.");
      }
    } catch {
      message.warning("Trình duyệt không cho phép đọc clipboard tự động.");
    }
  };

  const handleSingleSubmit = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? singleInput).trim();
    if (!target) {
      message.warning("Vui lòng nhập link hoặc username Facebook.");
      return;
    }

    setSingleLoading(true);
    setSingleResult(null);

    try {
      const res = await fetch("/api/get-uid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });
      const data = await res.json();

      if (data?.result) {
        setSingleResult(data.result);
        if (data.result.success) {
          saveToHistory([data.result]);
          message.success(`Lấy UID thành công: ${data.result.uid}`);
        } else {
          message.error(data.result.error || "Không thể lấy UID.");
        }
      } else {
        const errMsg = data?.error || "Đã xảy ra lỗi khi xử lý.";
        setSingleResult({ success: false, input: target, error: errMsg });
        message.error(errMsg);
      }
    } catch {
      const errMsg = "Không thể kết nối tới máy chủ. Vui lòng thử lại.";
      setSingleResult({ success: false, input: target, error: errMsg });
      message.error(errMsg);
    } finally {
      setSingleLoading(false);
    }
  };

  const batchLines = useMemo(
    () =>
      batchInput
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    [batchInput]
  );

  const handleBatchSubmit = async () => {
    if (batchLines.length === 0) {
      message.warning("Vui lòng nhập ít nhất 1 link Facebook.");
      return;
    }
    if (batchLines.length > 50) {
      message.warning("Mỗi lần chỉ hỗ trợ tối đa 50 link.");
      return;
    }

    setBatchLoading(true);
    setBatchResults([]);

    try {
      const res = await fetch("/api/get-uid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: batchLines }),
      });
      const data = await res.json();

      if (data?.success && Array.isArray(data.results)) {
        setBatchResults(data.results);
        saveToHistory(data.results);
        message.success(
          `Hoàn tất: ${data.succeeded}/${data.total} link lấy UID thành công.`
        );
      } else {
        message.error(data?.error || "Không thể xử lý danh sách link.");
      }
    } catch {
      message.error("Không thể kết nối tới máy chủ.");
    } finally {
      setBatchLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (batchResults.length === 0) return;
    const header = ["STT", "Input", "UID", "Ten", "Loai", "TrangThai", "Loi"];
    const rows = batchResults.map((r, i) => [
      String(i + 1),
      `"${(r.input || "").replace(/"/g, '""')}"`,
      `"${(r.uid || "").replace(/"/g, '""')}"`,
      `"${(r.name || "").replace(/"/g, '""')}"`,
      `"${r.type ? TYPE_META[r.type].label : ""}"`,
      r.success ? "Thanh cong" : "That bai",
      `"${(r.error || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      "\uFEFF" + [header.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `facebook-uids-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    message.success("Đã tải xuống file CSV.");
  };

  const removeHistoryItem = (id: string) => {
    const next = getHistorySnapshot().filter((item) => item.id !== id);
    writeHistoryStore(next);
  };

  const clearHistory = () => {
    writeHistoryStore([]);
    message.success("Đã xóa toàn bộ lịch sử.");
  };

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.uid.toLowerCase().includes(q) ||
        item.input.toLowerCase().includes(q) ||
        (item.name && item.name.toLowerCase().includes(q))
    );
  }, [history, historySearch]);

  const batchStats = useMemo(() => {
    const total = batchResults.length;
    const succeeded = batchResults.filter((r) => r.success).length;
    return { total, succeeded, failed: total - succeeded };
  }, [batchResults]);

  const batchColumns: TableColumnsType<FbUidResult> = [
    {
      title: "#",
      width: 56,
      align: "center",
      render: (_, __, index) => index + 1,
    },
    {
      title: "Link / Đầu vào",
      dataIndex: "input",
      ellipsis: true,
      render: (val: string) => (
        <Tooltip title={val}>
          <Text ellipsis style={{ maxWidth: 260 }}>
            {val}
          </Text>
        </Tooltip>
      ),
    },
    {
      title: "UID",
      dataIndex: "uid",
      width: 220,
      render: (uid: string | undefined) =>
        uid ? (
          <Space size="small">
            <Text strong className="uid-mono" style={{ color: token.colorPrimary }}>
              {uid}
            </Text>
            <Tooltip title="Sao chép UID">
              <Button
                type="text"
                size="small"
                icon={<CopyOutlined />}
                onClick={() => copyText(uid)}
              />
            </Tooltip>
          </Space>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Tên",
      dataIndex: "name",
      ellipsis: true,
      render: (name?: string) => name || <Text type="secondary">—</Text>,
    },
    {
      title: "Loại",
      dataIndex: "type",
      width: 130,
      render: (type?: FbEntityType) => {
        if (!type) return <Text type="secondary">—</Text>;
        const meta = TYPE_META[type];
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: "Trạng thái",
      dataIndex: "success",
      width: 130,
      render: (ok: boolean, record) =>
        ok ? (
          <Tag icon={<CheckCircleOutlined />} color="success">
            Thành công
          </Tag>
        ) : (
          <Tooltip title={record.error}>
            <Tag icon={<CloseCircleOutlined />} color="error">
              Thất bại
            </Tag>
          </Tooltip>
        ),
    },
  ];

  const historyColumns: TableColumnsType<HistoryItem> = [
    {
      title: "UID",
      dataIndex: "uid",
      width: 220,
      render: (uid: string) => (
        <Space size="small">
          <Text strong className="uid-mono" style={{ color: token.colorPrimary }}>
            {uid}
          </Text>
          <Tooltip title="Sao chép UID">
            <Button
              type="text"
              size="small"
              icon={<CopyOutlined />}
              onClick={() => copyText(uid)}
            />
          </Tooltip>
        </Space>
      ),
    },
    {
      title: "Tên / Link gốc",
      dataIndex: "input",
      ellipsis: true,
      render: (input: string, record) => (
        <Flex vertical gap={2}>
          {record.name && <Text strong>{record.name}</Text>}
          <Text type="secondary" ellipsis style={{ fontSize: 12 }}>
            {input}
          </Text>
        </Flex>
      ),
    },
    {
      title: "Loại",
      dataIndex: "type",
      width: 135,
      render: (type: FbEntityType) => {
        const meta = TYPE_META[type] ?? TYPE_META.unknown;
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: "Thời gian",
      dataIndex: "createdAt",
      width: 165,
      render: (iso: string) =>
        new Date(iso).toLocaleString("vi-VN", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
    },
    {
      title: "Thao tác",
      width: 110,
      align: "center",
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Mở trên Facebook">
            <Button
              type="text"
              size="small"
              icon={<ExportOutlined />}
              href={record.profileUrl}
              target="_blank"
              rel="noopener noreferrer"
            />
          </Tooltip>
          <Tooltip title="Xóa">
            <Button
              type="text"
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => removeHistoryItem(record.id)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const socialChannels = [
    {
      key: "website",
      title: "Website",
      desc: "top1smm.vn",
      href: "https://top1smm.vn/",
      color: "#1677ff",
      bg: isDark ? "rgba(22, 119, 255, 0.16)" : "#e6f4ff",
      icon: <GlobalOutlined style={{ fontSize: 22, color: "#1677ff" }} />,
    },
    {
      key: "group",
      title: "Group cộng đồng",
      desc: "Hỏi đáp & chia sẻ",
      href: "/",
      color: "#08979c",
      bg: isDark ? "rgba(8, 151, 156, 0.16)" : "#e6fffb",
      icon: <TeamOutlined style={{ fontSize: 22, color: "#08979c" }} />,
    },
    {
      key: "fanpage",
      title: "Fanpage",
      desc: "Cập nhật tin tức mới nhất",
      href: "https://www.facebook.com/gaudzprovip/",
      color: "#1877F2",
      bg: isDark ? "rgba(24, 119, 242, 0.16)" : "#e8f3ff",
      icon: <FacebookFilled style={{ fontSize: 22, color: "#1877F2" }} />,
    },
    {
      key: "youtube",
      title: "Youtube",
      desc: "Hướng dẫn bằng video",
      href: "https://www.youtube.com/channel/UCwxgewBV-Qppzt9uCm2W6pg",
      color: "#FF0000",
      bg: isDark ? "rgba(255, 0, 0, 0.16)" : "#fff1f0",
      icon: <YoutubeFilled style={{ fontSize: 22, color: "#FF0000" }} />,
    },
  ];

  const featureCards = [
    {
      key: "speed",
      title: "Tốc độ tức thì",
      desc: "Lấy ID chỉ trong dưới 1 giây, không quảng cáo, không chờ đợi.",
      bg: isDark ? "rgba(250, 173, 20, 0.16)" : "#fffbe6",
      icon: <ThunderboltFilled style={{ fontSize: 24, color: "#faad14" }} />,
    },
    {
      key: "security",
      title: "Bảo mật tuyệt đối",
      desc: "Không yêu cầu đăng nhập, không lưu link và dữ liệu của bạn.",
      bg: isDark ? "rgba(82, 196, 26, 0.16)" : "#f6ffed",
      icon: <LockFilled style={{ fontSize: 24, color: "#52c41a" }} />,
    },
    {
      key: "versatile",
      title: "Hỗ trợ đa dạng",
      desc: "UID profile, group, page, post, video, photo — đều xử lý tốt.",
      bg: isDark ? "rgba(24, 119, 242, 0.16)" : "#e6f4ff",
      icon: <AimOutlined style={{ fontSize: 24, color: "#1877F2" }} />,
    },
    {
      key: "responsive",
      title: "Tương thích mọi thiết bị",
      desc: "Giao diện responsive, chạy mượt trên điện thoại & máy tính.",
      bg: isDark ? "rgba(114, 46, 209, 0.16)" : "#f9f0ff",
      icon: <MobileOutlined style={{ fontSize: 24, color: "#722ed1" }} />,
    },
  ];

  const faqItems = [
    {
      key: "0",
      label: "Công cụ có miễn phí và giới hạn số lần sử dụng không?",
      children: (
        <Paragraph style={{ marginBottom: 0 }}>
          Hoàn toàn miễn phí và không giới hạn số lần sử dụng. Bạn không cần
          đăng ký hay đăng nhập tài khoản.
        </Paragraph>
      ),
    },
    {
      key: "1",
      label: "UID Facebook là gì và dùng để làm gì?",
      children: (
        <Paragraph style={{ marginBottom: 0 }}>
          UID (User ID) là mã định danh dạng số duy nhất mà Facebook cấp cho mỗi
          tài khoản cá nhân, Fanpage, Nhóm (Group), Bài viết hoặc Sự kiện. UID
          thường được dùng trong lập trình Graph API, quản lý cộng đồng, tạo
          đường dẫn rút gọn dạng <Text code>https://fb.com/&lt;UID&gt;</Text>{" "}
          hoặc chạy các công cụ hỗ trợ marketing hợp lệ.
        </Paragraph>
      ),
    },
    {
      key: "2",
      label: "Công cụ hỗ trợ những định dạng link nào?",
      children: (
        <Paragraph style={{ marginBottom: 0 }}>
          Bạn có thể nhập hầu hết các dạng link Facebook:{" "}
          <Text code>facebook.com/username</Text>,{" "}
          <Text code>facebook.com/profile.php?id=...</Text>,{" "}
          <Text code>facebook.com/groups/...</Text>,{" "}
          <Text code>facebook.com/share/...</Text>,{" "}
          <Text code>fb.com/...</Text>, <Text code>@username</Text> hoặc nhập
          thẳng dãy số UID.
        </Paragraph>
      ),
    },
    {
      key: "3",
      label: "Tại sao một số link không lấy được UID?",
      children: (
        <Paragraph style={{ marginBottom: 0 }}>
          Với các đường dẫn chứa sẵn ID (như <Text code>profile.php?id=...</Text>{" "}
          hay <Text code>groups/123...</Text>), công cụ trích xuất trực tiếp với
          tỷ lệ thành công 100%. Với link dạng username (vanity URL), hệ thống
          sẽ truy vấn trang công khai của Facebook; nếu tài khoản đặt chế độ
          riêng tư, đã bị khóa hoặc Facebook yêu cầu đăng nhập thì không thể đọc
          UID công khai.
        </Paragraph>
      ),
    },
  ];

  return (
    <Layout id="top" style={{ minHeight: "100vh", background: token.colorBgLayout }}>
      {/* Header */}
      <Header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 100,
          display: "flex",
          alignItems: "center",
          padding: "0 20px",
          background: token.colorBgContainer,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          height: 68,
        }}
      >
        <Flex
          align="center"
          justify="space-between"
          style={{ width: "100%", maxWidth: 1020, margin: "0 auto" }}
          gap={16}
        >
          {/* Logo */}
          <a
            href="#top"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              textDecoration: "none",
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: "linear-gradient(135deg, #40a9ff 0%, #1677ff 100%)",
                boxShadow: "0 4px 12px rgba(22, 119, 255, 0.28)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <SearchOutlined style={{ fontSize: 19, color: "#ffffff" }} />
            </div>
            <span
              style={{
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: -0.3,
                color: token.colorText,
                lineHeight: 1,
              }}
            >
              Get<span style={{ color: "#1677ff" }}>ID</span> Facebook
            </span>
          </a>

          {/* Center Navigation */}
          <nav className="header-nav" aria-label="Điều hướng chính">
            <a href="#top" style={{ color: token.colorTextSecondary }}>
              Trang chủ
            </a>
            <a href="#features" style={{ color: token.colorTextSecondary }}>
              Tính năng
            </a>
            <a href="#faq" style={{ color: token.colorTextSecondary }}>
              FAQ
            </a>
            <a href="#support" style={{ color: token.colorTextSecondary }}>
              Hỗ trợ
            </a>
          </nav>

          {/* Right CTA + Theme toggle */}
          <Space size={10}>
            <Tooltip
              title={
                isDark
                  ? "Chuyển sang giao diện sáng"
                  : "Chuyển sang giao diện tối"
              }
            >
              <Button
                shape="circle"
                icon={isDark ? <SunOutlined /> : <MoonOutlined />}
                onClick={onToggleTheme}
              />
            </Tooltip>
            <Button
              type="primary"
              size="large"
              href="https://top1smm.vn/"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                fontWeight: 600,
                borderRadius: 10,
                paddingInline: 18,
                boxShadow: "0 4px 12px rgba(22, 119, 255, 0.25)",
              }}
            >
              Top1Smm.Vn <ArrowRightOutlined style={{ marginLeft: 4 }} />
            </Button>
          </Space>
        </Flex>
      </Header>

      {/* Main Content */}
      <Content
        style={{
          width: "100%",
          maxWidth: 1020,
          margin: "0 auto",
          padding: "32px 16px 48px",
        }}
      >
        {/* Hero */}
        <Flex
          vertical
          align="center"
          style={{ textAlign: "center", marginBottom: 28 }}
          gap={8}
        >
          <Title level={2} style={{ marginBottom: 4 }}>
            Công cụ Lấy UID Facebook Trực Tuyến
          </Title>
          <Paragraph
            type="secondary"
            style={{ maxWidth: 620, fontSize: 15, marginBottom: 0 }}
          >
            Dán đường dẫn Facebook (Trang cá nhân, Fanpage, Nhóm, Bài viết hoặc
            link chia sẻ) để lấy mã định danh UID chỉ trong vài giây.
          </Paragraph>
        </Flex>

        {/* Main Tool Card */}
        <Card
          styles={{ body: { padding: "12px 24px 24px" } }}
          style={{
            borderRadius: 14,
            boxShadow: isDark
              ? "0 8px 24px rgba(0, 0, 0, 0.35)"
              : "0 8px 24px rgba(24, 119, 242, 0.08)",
            marginBottom: 28,
          }}
        >
          <Tabs
            size="large"
            defaultActiveKey="single"
            items={[
              {
                key: "single",
                label: (
                  <span>
                    <SearchOutlined /> Lấy 1 UID
                  </span>
                ),
                children: (
                  <Flex vertical gap={20} style={{ paddingTop: 8 }}>
                    <Flex gap={8} wrap="wrap">
                      <Input
                        size="large"
                        style={{ flex: 1, minWidth: 260 }}
                        prefix={<LinkOutlined style={{ color: token.colorTextQuaternary }} />}
                        placeholder="Nhập link Facebook hoặc username (VD: https://facebook.com/zuck)"
                        value={singleInput}
                        onChange={(e) => setSingleInput(e.target.value)}
                        onPressEnter={() => handleSingleSubmit()}
                        allowClear
                      />
                      <Tooltip title="Dán từ clipboard">
                        <Button
                          size="large"
                          icon={<SnippetsOutlined />}
                          onClick={() => pasteInto(setSingleInput)}
                        >
                          Dán
                        </Button>
                      </Tooltip>
                      <Button
                        type="primary"
                        size="large"
                        icon={<SearchOutlined />}
                        loading={singleLoading}
                        onClick={() => handleSingleSubmit()}
                      >
                        Lấy UID
                      </Button>
                    </Flex>

                    {/* Quick Examples */}
                    <Flex align="center" gap={8} wrap="wrap">
                      <Text type="secondary" style={{ fontSize: 13 }}>
                        Thử nhanh:
                      </Text>
                      {SAMPLE_LINKS.map((sample) => (
                        <Tag
                          key={sample.value}
                          style={{ cursor: "pointer", marginInlineEnd: 0 }}
                          onClick={() => {
                            setSingleInput(sample.value);
                            handleSingleSubmit(sample.value);
                          }}
                        >
                          {sample.label}
                        </Tag>
                      ))}
                    </Flex>

                    {/* Single Result */}
                    {singleResult && (
                      <>
                        {singleResult.success && singleResult.uid ? (
                          <Card
                            type="inner"
                            style={{
                              borderColor: token.colorPrimaryBorder,
                              background: isDark
                                ? "rgba(24, 119, 242, 0.08)"
                                : "#f0f7ff",
                            }}
                          >
                            <Flex
                              justify="space-between"
                              align="center"
                              wrap="wrap"
                              gap={16}
                              style={{ marginBottom: 16 }}
                            >
                              <Flex vertical gap={4}>
                                <Text type="secondary" style={{ fontSize: 13 }}>
                                  UID FACEBOOK TÌM ĐƯỢC
                                </Text>
                                <Text
                                  strong
                                  className="uid-mono"
                                  style={{
                                    fontSize: 30,
                                    color: token.colorPrimary,
                                    letterSpacing: 0.5,
                                  }}
                                >
                                  {singleResult.uid}
                                </Text>
                              </Flex>

                              <Space wrap>
                                <Button
                                  type="primary"
                                  size="large"
                                  icon={<CopyOutlined />}
                                  onClick={() => copyText(singleResult.uid!)}
                                >
                                  Sao chép UID
                                </Button>
                                <Button
                                  size="large"
                                  icon={<ExportOutlined />}
                                  href={
                                    singleResult.profileUrl ??
                                    `https://fb.com/${singleResult.uid}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  Mở Facebook
                                </Button>
                              </Space>
                            </Flex>

                            <Descriptions
                              size="small"
                              bordered
                              column={{ xs: 1, sm: 2 }}
                            >
                              <Descriptions.Item label="Loại đối tượng">
                                {singleResult.type ? (
                                  <Tag color={TYPE_META[singleResult.type].color}>
                                    {TYPE_META[singleResult.type].label}
                                  </Tag>
                                ) : (
                                  "—"
                                )}
                              </Descriptions.Item>
                              <Descriptions.Item label="Phương thức">
                                {singleResult.method
                                  ? METHOD_LABEL[singleResult.method]
                                  : "—"}
                              </Descriptions.Item>
                              {singleResult.name && (
                                <Descriptions.Item label="Tên / Tiêu đề" span={2}>
                                  <Text strong>{singleResult.name}</Text>
                                </Descriptions.Item>
                              )}
                              {singleResult.ownerUid &&
                                singleResult.ownerUid !== singleResult.uid && (
                                  <Descriptions.Item label="UID chủ bài viết" span={2}>
                                    <Space size="small">
                                      <Text strong className="uid-mono">
                                        {singleResult.ownerUid}
                                      </Text>
                                      <Button
                                        type="link"
                                        size="small"
                                        icon={<CopyOutlined />}
                                        onClick={() =>
                                          copyText(
                                            singleResult.ownerUid!,
                                            "UID chủ bài viết"
                                          )
                                        }
                                      >
                                        Copy
                                      </Button>
                                      <Button
                                        type="link"
                                        size="small"
                                        icon={<ExportOutlined />}
                                        href={`https://fb.com/${singleResult.ownerUid}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        Mở trang
                                      </Button>
                                    </Space>
                                  </Descriptions.Item>
                                )}
                              {singleResult.photoId &&
                                singleResult.photoId !== singleResult.uid && (
                                  <Descriptions.Item label="ID Ảnh (Photo ID)" span={2}>
                                    <Space size="small">
                                      <Text strong className="uid-mono">
                                        {singleResult.photoId}
                                      </Text>
                                      <Button
                                        type="link"
                                        size="small"
                                        icon={<CopyOutlined />}
                                        onClick={() =>
                                          copyText(
                                            singleResult.photoId!,
                                            "ID Ảnh"
                                          )
                                        }
                                      >
                                        Copy
                                      </Button>
                                    </Space>
                                  </Descriptions.Item>
                                )}
                              <Descriptions.Item label="Link rút gọn" span={2}>
                                <a
                                  href={
                                    singleResult.profileUrl ??
                                    `https://fb.com/${singleResult.uid}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {singleResult.profileUrl ??
                                    `https://fb.com/${singleResult.uid}`}
                                </a>
                              </Descriptions.Item>
                            </Descriptions>
                          </Card>
                        ) : (
                          <Alert
                            type="error"
                            showIcon
                            title="Không thể lấy UID"
                            description={
                              singleResult.error ||
                              "Vui lòng kiểm tra lại đường dẫn Facebook và thử lại."
                            }
                          />
                        )}
                      </>
                    )}
                  </Flex>
                ),
              },
              {
                key: "batch",
                label: (
                  <span>
                    <UnorderedListOutlined /> Lấy hàng loạt
                  </span>
                ),
                children: (
                  <Flex vertical gap={16} style={{ paddingTop: 8 }}>
                    <Flex justify="space-between" align="center" wrap="wrap" gap={8}>
                      <Text type="secondary">
                        Nhập mỗi link hoặc username trên 1 dòng (tối đa 50 link/lần):
                      </Text>
                      <Badge
                        count={`${batchLines.length} / 50 link`}
                        color={batchLines.length > 50 ? "red" : "#1877F2"}
                      />
                    </Flex>

                    <TextArea
                      rows={6}
                      placeholder={
                        "https://www.facebook.com/profile.php?id=4\nhttps://www.facebook.com/zuck\nhttps://www.facebook.com/groups/123456789012345"
                      }
                      value={batchInput}
                      onChange={(e) => setBatchInput(e.target.value)}
                    />

                    <Flex justify="space-between" wrap="wrap" gap={8}>
                      <Space wrap>
                        <Button
                          icon={<SnippetsOutlined />}
                          onClick={() => pasteInto(setBatchInput)}
                        >
                          Dán danh sách
                        </Button>
                        <Button
                          icon={<ClearOutlined />}
                          onClick={() => {
                            setBatchInput("");
                            setBatchResults([]);
                          }}
                        >
                          Xóa
                        </Button>
                      </Space>

                      <Button
                        type="primary"
                        size="large"
                        icon={<ThunderboltOutlined />}
                        loading={batchLoading}
                        onClick={handleBatchSubmit}
                      >
                        Lấy UID hàng loạt
                      </Button>
                    </Flex>

                    {batchResults.length > 0 && (
                      <>
                        <Row gutter={[12, 12]}>
                          <Col xs={24} sm={8}>
                            <Card size="small">
                              <Statistic
                                title="Tổng số link"
                                value={batchStats.total}
                              />
                            </Card>
                          </Col>
                          <Col xs={12} sm={8}>
                            <Card size="small">
                              <Statistic
                                title="Thành công"
                                value={batchStats.succeeded}
                                styles={{ content: { color: "#389e0d" } }}
                              />
                            </Card>
                          </Col>
                          <Col xs={12} sm={8}>
                            <Card size="small">
                              <Statistic
                                title="Thất bại"
                                value={batchStats.failed}
                                styles={{ content: { color: "#cf1322" } }}
                              />
                            </Card>
                          </Col>
                        </Row>

                        <Flex justify="flex-end" gap={8} wrap="wrap">
                          <Button
                            icon={<CopyOutlined />}
                            disabled={batchStats.succeeded === 0}
                            onClick={() => {
                              const uids = batchResults
                                .filter((r) => r.success && r.uid)
                                .map((r) => r.uid)
                                .join("\n");
                              copyText(uids, `${batchStats.succeeded} UID`);
                            }}
                          >
                            Copy tất cả UID
                          </Button>
                          <Button
                            icon={<DownloadOutlined />}
                            onClick={handleExportCsv}
                          >
                            Xuất CSV
                          </Button>
                        </Flex>

                        <Table<FbUidResult>
                          rowKey={(record, idx) => `${record.input}-${idx}`}
                          columns={batchColumns}
                          dataSource={batchResults}
                          size="middle"
                          scroll={{ x: 760 }}
                          pagination={{ pageSize: 10, showSizeChanger: true }}
                        />
                      </>
                    )}
                  </Flex>
                ),
              },
              {
                key: "history",
                label: (
                  <Space size={6}>
                    <HistoryOutlined />
                    <span>Lịch sử</span>
                    {history.length > 0 && (
                      <Badge
                        count={history.length}
                        size="small"
                        color="#1877F2"
                      />
                    )}
                  </Space>
                ),
                children: (
                  <Flex vertical gap={16} style={{ paddingTop: 8 }}>
                    <Flex justify="space-between" wrap="wrap" gap={8}>
                      <Input
                        style={{ maxWidth: 320 }}
                        prefix={<SearchOutlined />}
                        placeholder="Tìm theo UID, tên hoặc link..."
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                        allowClear
                      />
                      <Space wrap>
                        <Button
                          icon={<CopyOutlined />}
                          disabled={filteredHistory.length === 0}
                          onClick={() => {
                            const uids = filteredHistory
                              .map((h) => h.uid)
                              .join("\n");
                            copyText(uids, `${filteredHistory.length} UID`);
                          }}
                        >
                          Copy tất cả UID
                        </Button>
                        <Popconfirm
                          title="Xóa toàn bộ lịch sử?"
                          description="Hành động này không thể hoàn tác."
                          okText="Xóa"
                          cancelText="Hủy"
                          onConfirm={clearHistory}
                          disabled={history.length === 0}
                        >
                          <Button
                            danger
                            icon={<DeleteOutlined />}
                            disabled={history.length === 0}
                          >
                            Xóa lịch sử
                          </Button>
                        </Popconfirm>
                      </Space>
                    </Flex>

                    {filteredHistory.length > 0 ? (
                      <Table<HistoryItem>
                        rowKey="id"
                        columns={historyColumns}
                        dataSource={filteredHistory}
                        size="middle"
                        scroll={{ x: 720 }}
                        pagination={{ pageSize: 10, showSizeChanger: true }}
                      />
                    ) : (
                      <Empty
                        description={
                          history.length === 0
                            ? "Chưa có lịch sử tra cứu nào."
                            : "Không tìm thấy kết quả phù hợp."
                        }
                        style={{ padding: "32px 0" }}
                      />
                    )}
                  </Flex>
                ),
              },
              {
                key: "api",
                label: (
                  <span>
                    <ApiOutlined /> API cho Dev
                  </span>
                ),
                children: <ApiDocsTab />,
              },
            ]}
          />
        </Card>

        {/* Follow Us Section */}
        <div id="support" style={{ marginBottom: 32, scrollMarginTop: 84 }}>
          <Title level={4} style={{ marginBottom: 14 }}>
            Theo dõi chúng tôi
          </Title>
          <Row gutter={[14, 14]}>
            {socialChannels.map((item) => (
              <Col xs={24} sm={12} lg={6} key={item.key}>
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: "block", height: "100%" }}
                >
                  <Card
                    hoverable
                    size="small"
                    style={{ height: "100%", borderRadius: 12 }}
                    styles={{ body: { padding: 16 } }}
                  >
                    <Flex align="center" gap={12}>
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 10,
                          background: item.bg,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {item.icon}
                      </div>
                      <Flex vertical style={{ minWidth: 0 }}>
                        <Text strong ellipsis>
                          {item.title}
                        </Text>
                        <Text
                          type="secondary"
                          ellipsis
                          style={{ fontSize: 12 }}
                        >
                          {item.desc}
                        </Text>
                      </Flex>
                    </Flex>
                  </Card>
                </a>
              </Col>
            ))}
          </Row>
        </div>

        {/* Why Choose Us Section */}
        <div id="features" style={{ marginBottom: 32, scrollMarginTop: 84 }}>
          <Flex
            vertical
            align="center"
            style={{ textAlign: "center", marginBottom: 20 }}
            gap={4}
          >
            <Title level={3} style={{ marginBottom: 4 }}>
              Tại sao chọn công cụ của chúng tôi?
            </Title>
            <Paragraph type="secondary" style={{ marginBottom: 0 }}>
              Được tối ưu để xử lý hàng triệu request mỗi ngày — nhẹ, nhanh,
              không quảng cáo.
            </Paragraph>
          </Flex>

          <Row gutter={[16, 16]}>
            {featureCards.map((feat) => (
              <Col xs={24} sm={12} lg={6} key={feat.key}>
                <Card
                  style={{ height: "100%", borderRadius: 12 }}
                  styles={{ body: { padding: 20 } }}
                >
                  <Flex vertical gap={12}>
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 12,
                        background: feat.bg,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {feat.icon}
                    </div>
                    <Text strong style={{ fontSize: 16 }}>
                      {feat.title}
                    </Text>
                    <Paragraph
                      type="secondary"
                      style={{ marginBottom: 0, fontSize: 13.5 }}
                    >
                      {feat.desc}
                    </Paragraph>
                  </Flex>
                </Card>
              </Col>
            ))}
          </Row>
        </div>

        {/* FAQ Section */}
        <Card
          id="faq"
          title={
            <Space>
              <QuestionCircleOutlined style={{ color: token.colorPrimary }} />
              <span>Câu hỏi thường gặp</span>
            </Space>
          }
          style={{ borderRadius: 14, scrollMarginTop: 84 }}
        >
          <Collapse ghost items={faqItems} defaultActiveKey={["0"]} />
        </Card>
      </Content>

      <Footer
        style={{
          textAlign: "center",
          background: "transparent",
          padding: "16px 24px 28px",
        }}
      >
        <Text type="secondary">
          Get UID Facebook • Xây dựng bằng Next.js & Ant Design
        </Text>
      </Footer>
    </Layout>
  );
}

export default function GetUidApp() {
  const [isDark, setIsDark] = useState(false);

  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: "#1877F2",
          borderRadius: 10,
          fontFamily:
            'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        },
      }}
    >
      <AntdApp>
        <GetUidWorkspace
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
        />
      </AntdApp>
    </ConfigProvider>
  );
}
