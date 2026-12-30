"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  App as AntdApp,
  Badge,
  Button,
  Card,
  Col,
  Collapse,
  ConfigProvider,
  Flex,
  Input,
  Layout,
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
  CheckCircleOutlined,
  ClearOutlined,
  CloseCircleOutlined,
  CopyOutlined,
  DownloadOutlined,
  FacebookFilled,
  GlobalOutlined,
  LockFilled,
  MobileOutlined,
  PlaySquareOutlined,
  QuestionCircleOutlined,
  SnippetsOutlined,
  TeamOutlined,
  ThunderboltFilled,
  ThunderboltOutlined,
  UnorderedListOutlined,
  YoutubeFilled,
} from "@ant-design/icons";
import type { TikTokCheckResult } from "@/lib/tiktok";
import SiteHeader from "@/components/SiteHeader";
import TikTokTab from "@/components/TikTokTab";
import ApiDocsTab from "@/components/ApiDocsTab";

const { Content, Footer } = Layout;
const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

function TikTokWorkspace({
  isDark,
  onToggleTheme,
}: {
  isDark: boolean;
  onToggleTheme: () => void;
}) {
  const { message } = AntdApp.useApp();
  const { token } = theme.useToken();

  // Batch state
  const [batchInput, setBatchInput] = useState("");
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchResults, setBatchResults] = useState<TikTokCheckResult[]>([]);

  const batchLines = useMemo(
    () =>
      batchInput
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
    [batchInput]
  );

  const batchStats = useMemo(() => {
    const total = batchResults.length;
    const succeeded = batchResults.filter((r) => r.success).length;
    return { total, succeeded, failed: total - succeeded };
  }, [batchResults]);

  const copyText = async (text: string, label = "ID") => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(`Đã sao chép ${label}!`);
    } catch {
      message.error("Không thể truy cập clipboard.");
    }
  };

  const pasteBatch = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setBatchInput(text.trim());
        message.success("Đã dán danh sách từ clipboard.");
      } else {
        message.info("Clipboard đang trống.");
      }
    } catch {
      message.warning("Trình duyệt không cho phép đọc clipboard tự động.");
    }
  };

  const handleBatchSubmit = async () => {
    if (batchLines.length === 0) {
      message.warning("Vui lòng nhập ít nhất 1 link hoặc @username TikTok.");
      return;
    }
    if (batchLines.length > 30) {
      message.warning("Mỗi lần chỉ hỗ trợ tối đa 30 link TikTok.");
      return;
    }

    setBatchLoading(true);
    setBatchResults([]);

    try {
      const res = await fetch("/api/v1/tiktok", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: batchLines }),
      });
      const json = await res.json();

      if (json?.success && Array.isArray(json.data)) {
        setBatchResults(json.data);
        message.success(
          `Hoàn tất: ${json.summary?.succeeded ?? 0}/${json.summary?.total ?? json.data.length} link thành công.`
        );
      } else {
        message.error(json?.error?.message || "Không thể xử lý danh sách.");
      }
    } catch {
      message.error("Không thể kết nối tới máy chủ.");
    } finally {
      setBatchLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (batchResults.length === 0) return;
    const header = [
      "STT",
      "Input",
      "ID",
      "UserUID",
      "SecUID",
      "Username",
      "Follower",
      "Views",
      "TrangThai",
      "Loi",
    ];
    const rows = batchResults.map((r, i) => [
      String(i + 1),
      `"${(r.input || "").replace(/"/g, '""')}"`,
      `"${(r.id || "").replace(/"/g, '""')}"`,
      `"${(r.user?.uid || "").replace(/"/g, '""')}"`,
      `"${(r.user?.secUid || "").replace(/"/g, '""')}"`,
      `"${(r.user?.username || "").replace(/"/g, '""')}"`,
      String(r.user?.stats?.followers ?? ""),
      String(r.video?.stats?.views ?? ""),
      r.success ? "Thanh cong" : "That bai",
      `"${(r.error || "").replace(/"/g, '""')}"`,
    ]);

    const csv =
      "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tiktok-check-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    message.success("Đã tải xuống file CSV.");
  };

  const batchColumns: TableColumnsType<TikTokCheckResult> = [
    {
      title: "#",
      width: 52,
      align: "center",
      render: (_, __, idx) => idx + 1,
    },
    {
      title: "Link / Username",
      dataIndex: "input",
      ellipsis: true,
      render: (val: string) => (
        <Tooltip title={val}>
          <Text ellipsis style={{ maxWidth: 200 }}>
            {val}
          </Text>
        </Tooltip>
      ),
    },
    {
      title: "ID (UID / Video ID)",
      dataIndex: "id",
      width: 210,
      render: (id?: string) =>
        id ? (
          <Space size="small">
            <Text strong className="uid-mono" style={{ color: token.colorPrimary }}>
              {id}
            </Text>
            <Button
              type="text"
              size="small"
              icon={<CopyOutlined />}
              onClick={() => copyText(id, "ID")}
            />
          </Space>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Kênh",
      width: 170,
      ellipsis: true,
      render: (_, r) =>
        r.user?.username ? (
          <Text>@{r.user.username}</Text>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Follower / View",
      width: 140,
      render: (_, r) => {
        if (r.video?.stats?.views !== undefined) {
          return (
            <Tag color="magenta">
              {new Intl.NumberFormat("vi-VN").format(r.video.stats.views)} view
            </Tag>
          );
        }
        if (r.user?.stats?.followers !== undefined) {
          return (
            <Tag color="blue">
              {new Intl.NumberFormat("vi-VN").format(r.user.stats.followers)}{" "}
              follow
            </Tag>
          );
        }
        return <Text type="secondary">—</Text>;
      },
    },
    {
      title: "Trạng thái",
      dataIndex: "success",
      width: 120,
      render: (ok: boolean, r) =>
        ok ? (
          <Tag icon={<CheckCircleOutlined />} color="success">
            Thành công
          </Tag>
        ) : (
          <Tooltip title={r.error}>
            <Tag icon={<CloseCircleOutlined />} color="error">
              Thất bại
            </Tag>
          </Tooltip>
        ),
    },
  ];

  const socialChannels = [
    {
      key: "website",
      title: "Website",
      desc: "traodoisub.com",
      href: "https://traodoisub.com/",
      bg: isDark ? "rgba(22, 119, 255, 0.16)" : "#e6f4ff",
      icon: <GlobalOutlined style={{ fontSize: 22, color: "#1677ff" }} />,
    },
    {
      key: "group",
      title: "Group cộng đồng",
      desc: "Hỏi đáp & chia sẻ",
      href: "https://www.facebook.com/groups/2564171870574339",
      bg: isDark ? "rgba(8, 151, 156, 0.16)" : "#e6fffb",
      icon: <TeamOutlined style={{ fontSize: 22, color: "#08979c" }} />,
    },
    {
      key: "fanpage",
      title: "Fanpage",
      desc: "Cập nhật tin tức mới nhất",
      href: "https://www.facebook.com/Support.TDS/",
      bg: isDark ? "rgba(24, 119, 242, 0.16)" : "#e8f3ff",
      icon: <FacebookFilled style={{ fontSize: 22, color: "#1877F2" }} />,
    },
    {
      key: "youtube",
      title: "Youtube",
      desc: "Hướng dẫn bằng video",
      href: "https://www.youtube.com/channel/UCwxgewBV-Qppzt9uCm2W6pg",
      bg: isDark ? "rgba(255, 0, 0, 0.16)" : "#fff1f0",
      icon: <YoutubeFilled style={{ fontSize: 22, color: "#FF0000" }} />,
    },
  ];

  const featureCards = [
    {
      key: "speed",
      title: "Tốc độ tức thì",
      desc: "Lấy ID, SecUID và thống kê TikTok chỉ trong dưới 1 giây, không quảng cáo.",
      bg: isDark ? "rgba(250, 173, 20, 0.16)" : "#fffbe6",
      icon: <ThunderboltFilled style={{ fontSize: 24, color: "#faad14" }} />,
    },
    {
      key: "security",
      title: "Bảo mật tuyệt đối",
      desc: "Không yêu cầu đăng nhập tài khoản TikTok, không lưu dữ liệu của bạn.",
      bg: isDark ? "rgba(82, 196, 26, 0.16)" : "#f6ffed",
      icon: <LockFilled style={{ fontSize: 24, color: "#52c41a" }} />,
    },
    {
      key: "versatile",
      title: "Hỗ trợ đa dạng",
      desc: "Profile (@username), Video, Photo, link rút gọn vt.tiktok.com, vm.tiktok.com.",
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
      label: "Công cụ check TikTok có miễn phí không?",
      children: (
        <Paragraph style={{ marginBottom: 0 }}>
          Hoàn toàn miễn phí và không giới hạn số lần sử dụng. Bạn không cần
          đăng ký hay đăng nhập tài khoản.
        </Paragraph>
      ),
    },
    {
      key: "1",
      label: "User ID (UID) và SecUID TikTok là gì?",
      children: (
        <Paragraph style={{ marginBottom: 0 }}>
          <Text strong>User ID (UID)</Text> là mã số định danh cố định của tài
          khoản TikTok (không đổi dù đổi @username).{" "}
          <Text strong>SecUID</Text> là mã định danh mã hóa (bắt đầu bằng{" "}
          <Text code>MS4wLjABAAAA...</Text>) thường dùng khi tích hợp API hoặc
          tool quản lý kênh TikTok.
        </Paragraph>
      ),
    },
    {
      key: "2",
      label: "Có hỗ trợ link rút gọn vt.tiktok.com không?",
      children: (
        <Paragraph style={{ marginBottom: 0 }}>
          Có. Hệ thống tự động giải chuyển hướng (redirect) cho cả{" "}
          <Text code>vt.tiktok.com</Text> và <Text code>vm.tiktok.com</Text> để
          lấy đầy đủ Video ID, lượt xem, thích, bình luận, chia sẻ và UID kênh.
        </Paragraph>
      ),
    },
  ];

  return (
    <Layout id="top" style={{ minHeight: "100vh", background: token.colorBgLayout }}>
      <SiteHeader isDark={isDark} onToggleTheme={onToggleTheme} />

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
            Công cụ Check TikTok — Lấy UID, SecUID & Video ID
          </Title>
          <Paragraph
            type="secondary"
            style={{ maxWidth: 660, fontSize: 15, marginBottom: 4 }}
          >
            Kiểm tra nhanh thông tin kênh TikTok (UID, SecUID, Follower, Lượt
            thích, Số video) và thông tin Video/Ảnh (Video ID, Lượt xem, Thích,
            Bình luận, Chia sẻ) không cần đăng nhập.
          </Paragraph>
          <Link href="/">
            <Button type="link" size="small" icon={<FacebookFilled />}>
              Chuyển sang công cụ Lấy UID Facebook
            </Button>
          </Link>
        </Flex>

        {/* Main Card */}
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
                    <PlaySquareOutlined /> Check 1 link TikTok
                  </span>
                ),
                children: <TikTokTab isDark={isDark} />,
              },
              {
                key: "batch",
                label: (
                  <span>
                    <UnorderedListOutlined /> Check hàng loạt
                  </span>
                ),
                children: (
                  <Flex vertical gap={16} style={{ paddingTop: 8 }}>
                    <Flex
                      justify="space-between"
                      align="center"
                      wrap="wrap"
                      gap={8}
                    >
                      <Text type="secondary">
                        Nhập mỗi link TikTok hoặc @username trên 1 dòng (tối đa
                        30 link/lần):
                      </Text>
                      <Badge
                        count={`${batchLines.length} / 30 link`}
                        color={batchLines.length > 30 ? "red" : "#1877F2"}
                      />
                    </Flex>

                    <TextArea
                      rows={6}
                      placeholder={
                        "@tiktok\n@khaby.lame\nhttps://www.tiktok.com/@tiktok"
                      }
                      value={batchInput}
                      onChange={(e) => setBatchInput(e.target.value)}
                    />

                    <Flex justify="space-between" wrap="wrap" gap={8}>
                      <Space wrap>
                        <Button
                          icon={<SnippetsOutlined />}
                          onClick={pasteBatch}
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
                        Check hàng loạt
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
                              const ids = batchResults
                                .filter((r) => r.success && r.id)
                                .map((r) => r.id)
                                .join("\n");
                              copyText(ids, `${batchStats.succeeded} ID`);
                            }}
                          >
                            Copy tất cả ID
                          </Button>
                          <Button
                            icon={<DownloadOutlined />}
                            onClick={handleExportCsv}
                          >
                            Xuất CSV
                          </Button>
                        </Flex>

                        <Table<TikTokCheckResult>
                          rowKey={(r, idx) => `${r.input}-${idx}`}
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
                key: "api",
                label: (
                  <span>
                    <ApiOutlined /> API TikTok
                  </span>
                ),
                children: <ApiDocsTab defaultPlatform="tiktok" />,
              },
            ]}
          />
        </Card>

        {/* Follow Us */}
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

        {/* Why Choose Us */}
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

        {/* FAQ */}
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
          GetID TikTok & Facebook • Top1Smm.Vn
        </Text>
      </Footer>
    </Layout>
  );
}

export default function TikTokPageApp() {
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
        <TikTokWorkspace
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
        />
      </AntdApp>
    </ConfigProvider>
  );
}
