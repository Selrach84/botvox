import { Shell } from './shell/Shell'
import { useLocation } from './shell/router'
import { ToastHost } from './ui/primitives'

import { CommerceDashboard } from './commerce/Dashboard'
import { Conversations } from './commerce/Conversations'
import { Orders } from './commerce/Orders'
import { Products } from './commerce/Products'
import { Customers } from './commerce/Customers'
import { Posts } from './commerce/Posts'
import { MarketingBroadcastScreen } from './commerce/MarketingBroadcast'
import { Statistics } from './commerce/Statistics'
import { Channels } from './commerce/Channels'
import { CallCenter } from './commerce/CallCenter'
import { CommerceSettingsScreen } from './commerce/Settings'

import { BotOverview } from './automation/Overview'
import { FlowBuilder } from './automation/FlowBuilder'
import { Triggers } from './automation/Triggers'
import { Sequences } from './automation/Sequences'
import { PersistentMenu } from './automation/PersistentMenu'
import { BotBroadcastScreen } from './automation/BotBroadcast'
import { CommentRules } from './automation/CommentRules'
import { Subscribers } from './automation/Subscribers'
import { GrowthTools } from './automation/GrowthTools'
import { BotAnalytics } from './automation/Analytics'
import { BotSettingsScreen } from './automation/Settings'

/** route id -> screen. Every id in ROUTES must appear here; the smoke harness asserts it. */
const SCREENS: Record<string, () => React.JSX.Element> = {
  'c.dashboard': CommerceDashboard,
  'c.conversations': Conversations,
  'c.orders': Orders,
  'c.products': Products,
  'c.customers': Customers,
  'c.posts': Posts,
  'c.broadcast': MarketingBroadcastScreen,
  'c.statistics': Statistics,
  'c.channels': Channels,
  'c.callcenter': CallCenter,
  'c.settings': CommerceSettingsScreen,
  'a.overview': BotOverview,
  'a.flows': FlowBuilder,
  'a.triggers': Triggers,
  'a.sequences': Sequences,
  'a.menu': PersistentMenu,
  'a.broadcast': BotBroadcastScreen,
  'a.comments': CommentRules,
  'a.subscribers': Subscribers,
  'a.growth': GrowthTools,
  'a.analytics': BotAnalytics,
  'a.settings': BotSettingsScreen,
}

export function App() {
  const loc = useLocation()
  const Screen = SCREENS[loc.route.id]
  return (
    <>
      <Shell>
        <div className={loc.route.flush ? 'page page--flush' : 'page'} data-testid={`screen-${loc.route.id}`} key={loc.route.id}>
          {Screen ? <Screen /> : null}
        </div>
      </Shell>
      <ToastHost />
    </>
  )
}
