// 대시보드(포크) IPC 채널 이름 — main · preload 가 함께 쓴다. 순수 상수만.
/** 대시보드 IPC 채널(main ↔ renderer). 이벤트는 dashboardEvent 하나에 kind 를 싣는다 */
export const DASHBOARD_IPC = {
  getWeekly: 'radar:getWeekly',
  getWeeklyHistory: 'radar:getWeeklyHistory',
  weeklyAdd: 'radar:weeklyAdd',
  weeklySetDone: 'radar:weeklySetDone',
  weeklyEdit: 'radar:weeklyEdit',
  weeklyRemove: 'radar:weeklyRemove',
  weeklyCarry: 'radar:weeklyCarry',
  weeklyPostpone: 'radar:weeklyPostpone',
  weeklyHideCarry: 'radar:weeklyHideCarry',
  weeklyReport: 'radar:weeklyReport',
  getDashboard: 'radar:getDashboard',
  setGreetingName: 'radar:setGreetingName',
  setNewsKeywords: 'radar:setNewsKeywords',
  chooseStudyDir: 'radar:chooseStudyDir',
  setCalendarShow: 'radar:setCalendarShow',
  runTool: 'radar:runTool',
  addTool: 'radar:addTool',
  renameTool: 'radar:renameTool',
  removeTool: 'radar:removeTool',
  moveTool: 'radar:moveTool',
  getStudy: 'radar:getStudy',
  openStudy: 'radar:openStudy',
  getGreeting: 'radar:getGreeting',
  getNews: 'radar:getNews',
  openNews: 'radar:openNews',
  getTrends: 'radar:getTrends',
  openTrend: 'radar:openTrend',
  getTarot: 'radar:getTarot',
  drawTarot: 'radar:drawTarot',
  getTarotLog: 'radar:getTarotLog',
  getWeeklyRecord: 'radar:getWeeklyRecord',
  /** main → renderer 이벤트 */
  dashboardEvent: 'radar:dashboardEvent',
} as const;

export type DashboardEventKind = 'weekly' | 'dashboard' | 'study' | 'news' | 'greeting' | 'trends' | 'tarot';
export const DASHBOARD_EVENT_KINDS: readonly DashboardEventKind[] = ['weekly', 'dashboard', 'study', 'news', 'greeting', 'trends', 'tarot'];
