# vueSuit 接入说明

vueSuit 是 django-vue-suit 的安装包。宿主项目用 Python 注册模型和管理配置，界面由 Vue 和 Ant Design Vue 渲染。运行时不需要 Node，浏览器构建文件随包发布。

当前版本是 `0.1.0`，开发状态为 Alpha。这个包还没有发布到 PyPI。

## 安装

需要 Python 3.12 或更新版本，以及 Django 5.2 LTS 到 6.1，也就是 `django>=5.2,<6.2`。

在 PyPI 发布之前，从源码或本地构建的发行包安装：

```bash
pip install /path/to/django-vue-suit
```

或者先构建 wheel，再安装该文件：

```bash
python -m pip install -U pip setuptools wheel build
python -m build
pip install dist/vuesuit-0.1.0-py3-none-any.whl
```

开发时也可以在仓库根目录执行：

```bash
pip install -e .
```

安装之后，宿主项目不必再把本仓库放进 `PYTHONPATH`。发布到 PyPI 之后，安装命令才会变成 `pip install vueSuit`。

## 配置

在 `INSTALLED_APPS` 中同时加入 `vueSuit.vueAdmin` 和 `vueSuit.vueForms`。管理界面的表单控件模板在 `vueSuit.vueForms` 里。缺少 `vueSuit.vueForms` 时，系统检查会报 `admin.E411`。`vueSuit.vuePacks` 随包发布，当前管理页面不依赖它。不要同时安装 `django.contrib.admin`。两个应用的日志模型会争用同一组反向关联名，系统检查会报 `fields.E304`。

```python
INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "vueSuit.vueAdmin",
    "vueSuit.vueForms",
    "myapp",
]
```

保留 session、auth、messages 中间件，以及 auth 和 messages 的模板上下文处理器。后台外壳会在同源 iframe 里打开页面，插件会给这些页面加上允许同源嵌入的响应头。若宿主改写了 `X_FRAME_OPTIONS`，需要保持同源页面可以嵌入。

在项目 `urls.py` 中挂上后台：

```python
from django.urls import path
from vueSuit import vueAdmin

urlpatterns = [
    path("admin/", vueAdmin.site.urls),
]
```

后台内部的权限不足页和未知后台地址由插件自己返回 Vue 页面。若希望站点级的 400、403、404、500 和 CSRF 失败页也使用同一套 Vue 页面，在 `urls.py` 和 `settings.py` 里接上：

```python
handler400 = "vueSuit.vueAdmin.views.errors.bad_request"
handler403 = "vueSuit.vueAdmin.views.errors.permission_denied"
handler404 = "vueSuit.vueAdmin.views.errors.page_not_found"
handler500 = "vueSuit.vueAdmin.views.errors.server_error"
```

```python
CSRF_FAILURE_VIEW = "vueSuit.vueAdmin.views.errors.csrf_failure"
```

然后执行迁移。`vueSuit.vueAdmin` 会创建 `vue_admin_log`，用来记录后台里的新增、修改和删除。

```bash
python manage.py migrate
python manage.py check
```

在业务应用的 `admin.py` 里注册模型。`vueSuit.vueAdmin` 会自动导入各应用的 `admin.py`。已有项目如果把注册写在 `vueAdmin.py`，也会被导入。同一个模型不要在两个文件里各注册一次。

```python
from vueSuit import vueAdmin
from .models import Note

@vueAdmin.register(Note)
class NoteAdmin(vueAdmin.ModelAdmin):
    list_display = ("title",)
```

业务应用的 `AppConfig` 可以设置 `vueAdmin_icon` 和 `vueAdmin_order`。不设置时，后台菜单仍然可以打开。

界面文案跟随 Django 的 `LANGUAGE_CODE`。当前语言是 `zh-hans` 或 `zh-cn` 时使用包内中文目录，其余语言使用源字符串。

## 静态文件

模板通过 `{% static %}` 引用包内的 `vueAdmin/` 静态文件，包括 `density.css`、`base-surface.css`、`theme.js` 和 `form-submit.js`。开发时由 `django.contrib.staticfiles` 从已安装应用提供这些文件。部署时收集到 `STATIC_ROOT`：

```bash
python manage.py collectstatic
```

确认 `STATIC_URL`、静态文件查找器和 Web 服务器都能提供收集后的文件。运行时不需要再执行前端构建。

## 扩展

模型字段默认使用的 Django 自带控件会换成对应的 Vue 控件。宿主自己的控件子类会原样保留，包括它的模板、渲染结果和 `Media`。自定义控件如果输出原生 `input`、`select` 或 `textarea`，提交时会带上这些带 `name` 的字段。更稳妥的做法是子类化 `vueForms` 控件，并输出已经会向表单注册的 Vue 组件。

列表筛选可以继续只自定义 `choices()`，这时仍使用默认下拉。若要换界面，给筛选器设置 `template`，指向一份 Vue 模板。Django 管理后台那种 HTML 列表模板不能直接用在这个 Vue 列表页上。

`ModelAdmin` 和 `InlineModelAdmin` 的子类可以声明嵌套的 `class Media`。子类没有自己覆盖 `media` 属性时，这些 CSS 和 JS 会合并进页面。编辑页和列表页会输出合并后的 media。登录页输出的是 `form.media`。

组件样式可以在 Python 里声明。站点默认写在 `VUE_STYLE`，模型上的 `ModelAdmin.vue_style` 覆盖站点默认，字段 widget 的 `vttrs` 再覆盖模型声明。只接受白名单属性。`style` 必须是字典，不能写颜色。

更完整的注册、样式和扩展示例见仓库根目录的 [README.md](../../README.md)。

## 已知限制

- 包尚未发布到 PyPI，不能按 `pip install vueSuit` 安装。
- 不能和 `django.contrib.admin` 一起启用。
- 开发状态是 Alpha。前端提示不能替代服务端字段校验和权限检查。
- 宿主在列表、只读字段、帮助文本和 `message_user` 里返回的自定义 HTML 按可信内容显示。
- 搜索参数和表格载荷以 JSON 脚本交给前端。
- 文件控件内部仍有隐藏的 `<input type="file">`，外面是 Vue 按钮。
- 删除确认页和修改密码页目前不输出 `ModelAdmin.media`。
- 自定义筛选模板必须是 Vue 模板。
- `vueSuit.vueForms` 目前没有独立的 `AppConfig`，但仍须写入 `INSTALLED_APPS`。
- 插件不附带用户管理注册。若要在后台管理用户，宿主需要自己注册用户模型。
- 模型若要使用“在站点上查看”，需要提供 `get_absolute_url`。
- 使用重置密码时，宿主需要自己配置邮件发送。
- 站点级错误页要宿主自己接上对应的 handler；不配时，只有后台内部的权限页和未知后台地址使用 Vue 页。
- 演示工程 `demo/` 只用于本仓库试验，不会打进 wheel。不要把演示数据库用于生产。
