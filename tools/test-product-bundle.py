"""离线扩展测试。安装 playwright、openpyxl 及 playwright 的 chromium 后运行此脚本。"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from time import monotonic
from zipfile import ZipFile, is_zipfile
import sys

from openpyxl import load_workbook
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EXT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT
TITLE = '测试商品 / 书本 & 练习册：套装【完整标题不能被压缩包文件名的长度限制截断】'
PNG = {f'/{i}.png': (ROOT / f'icons/icon{i}.png').read_bytes() for i in [16, 32, 48, 128]}
PNG['/copy.png'] = PNG['/other.png'] = PNG['/16.png']


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        path = self.path.split('?')[0]
        if path in PNG:
            content, mime = PNG[path], 'image/png'
        elif path in ['/combo', '/many', '/late', '/partial', '/empty', '/fail', '/carousel', '/duplicate']:
            base = f'http://127.0.0.1:{self.server.server_port}'
            body = f'''<!doctype html><meta charset="utf-8"><title>临时标题</title>
              <div class="goods-gallery"><img width="360" src="{base}/16.png?thumb=1"></div>
              <div class="sku"><img alt="蓝色" src="{base}/32.png"></div>
              <div class="recommend"><div class="swiper"><img width="360" src="{base}/128.png"></div></div>'''
            if path in ['/late', '/partial']:
                body += f'''<div class="detail-gallery">
                  <img width="360" src="{base}/128.png" data-src="{base}/48.png">
                  <img width="360" src="{base}/16.png?thumb=2"></div>
                  <script>
                    const goods = {{goodsID: '1234567', goodsName: '{TITLE}', topGallery: ['{base}/16.png']}};
                    window.rawData = {{store: {{initDataObj: {{goods}}}}}};
                    // 先显示部分图片，等用户按下打包后才补全商品数据。
                    document.addEventListener('click', e => {{
                      if (!e.target.closest('[data-act="download-all"]')) return;
                      setTimeout(() => Object.assign(goods, {{
                        detailGallery: [{{url:'{base}/48.png'}}, {{imgUrl:'{base}/16.png?resize=1'}}],
                        skus: [
                          {{skuID:'98765432101234567', specs:[{{spec_key:'款式',spec_value:'蓝色 & 白色'}}],
                            groupPrice:9.9, quantity:0, thumbUrl:'{base}/32.png'}},
                          {{skuId:'002', specs:[{{specKey:'款式',specValue:'黑色'}}],
                            groupPrice:12.9, quantity:17, thumbUrl:'{base}/32.png'}}
                        ]
                      }}), 100);
                    }});
                  </script>'''
            if path == '/partial':
                body = body.replace('class="detail-gallery"', 'class="hidden-detail"')
            if path in ['/carousel', '/duplicate']:
                slides = ''.join(f'<img aria-label="商品大图" data-src="{base}/{n}.png">'
                                 for n in [48, 16, 32, 48, 16])
                detail = 16 if path == '/duplicate' else 128
                body = f'''<!doctype html><meta charset="utf-8"><title>拼多多</title>
                    <div class="goods-container-v2">{slides}<div aria-label="共3张商品图 当前为第1张"></div>
                    <span class="enable-select">{TITLE}</span>
                    <img aria-label="查看图片" src="{base}/32.png">
                    <p>商品详情</p>
                    <img aria-label="查看图片" data-src="{base}/16.png">
                    <div aria-label="点击查看大图"><img data-src="{base}/{detail}.png"></div>
                    <div aria-label="点击查看大图"><img data-src="{base}/{detail}.png?size=1"></div>
                    <span>点击查看商品价格及其他说明</span>
                    <img aria-label="查看图片" src="{base}/48.png">
                    </div>'''
                if path == '/duplicate':
                    body = body.replace('data-src="' + base + '/32.png"', 'data-src="' + base + '/copy.png"')
                    body = body.replace('data-src="' + base + '/48.png"', 'data-src="' + base + '/other.png"')
            if path in ['/combo', '/many']:
                body += f'''<script>
                  const style = {{specKey:'款式',specValue:'电子资料网盘发货【无实物】'}};
                  const models = ['2027语文专升本全套打包【性价比高】','100套作文范文合集','古诗文答题模板'];
                  const rows = Array.from({{length:{503 if path == '/many' else 3}}}, (_,i)=>({{
                    skuId:String(1000+i), specs:[style,{{specKey:'型号',specValue:models[i] || '型号'+i}}],
                    thumbUrl:'{base}/32.png', groupPrice:10+i, quantity:i
                  }}));
                  const goods = {{goodsID:'1234567',goodsName:'临时标题',topGallery:['{base}/16.png'],
                    detailGallery:['{base}/48.png'],skus:rows.slice(0,1)}};
                  window.rawData = {{store:{{initDataObj:{{goods}}}}}};
                  document.addEventListener('click', e=>{{
                    if (e.target.closest('[data-tool="sku-table"],[data-act="download-all"]')) goods.skus=rows;
                  }}, true);
                </script>'''
            if path == '/fail':
                body += f'<h3>商品详情</h3><img width="360" src="{base}/404.png"><h3>猜你喜欢</h3><img width="360" src="{base}/128.png">'
            content, mime = body.encode(), 'text/html; charset=utf-8'
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.end_headers()
        self.wfile.write(content)


def check(page, downloads, url, action='download-all'):
    before = set(downloads.iterdir())
    page.goto(url)
    page.locator('#dts_item .act-check-none').click()
    button = page.locator(f'#dts_item [data-act="{action}"]')
    if action == 'download-all':
        with page.expect_download(timeout=18000) as pending:
            button.click()
        title = TITLE if any(f'/{case}?' in url for case in ('carousel', 'duplicate', 'late', 'partial')) else '临时标题'
        assert pending.value.suggested_filename == title.replace(' / ', ' ') + '.zip', pending.value.suggested_filename
        pending.value.path()
    else:
        button.click()
    page.wait_for_selector('#dts_dialog_mask .dts-dialog:is(.is-done,.is-warn,.is-fail)', timeout=18000)
    until = monotonic() + 6
    while monotonic() < until:
        files = [p for p in set(downloads.iterdir()) - before
                 if p.suffix != '.crdownload' and p.is_file() and is_zipfile(p)]
        if files:
            assert len(files) == 1
            with ZipFile(files[0]) as z:
                assert z.testzip() is None
                print(url.split('?')[0].split('/')[-1], action, z.namelist(), flush=True)
                return {n: z.read(n) for n in z.namelist()}
        page.wait_for_timeout(100)
    raise AssertionError(page.locator('#dts_dialog_mask').inner_text())


def run(ctx, downloads, base):
    page = ctx.new_page()
    page.set_default_timeout(7000)
    page.on('pageerror', lambda e: print('Page error:', e))
    for case, count in [('combo', 3), ('many', 503)]:
        url = f'{base}/{case}?dts_test=pdd&goods_id=1234567'
        page.goto(url)
        page.locator('#dts_item [data-tool="sku-table"]').click()
        cells = page.locator('#sp-sku-box .sp-tbl-spec')
        cells.first.wait_for()
        assert cells.count() == count, cells.count()
        assert '款式:电子资料网盘发货【无实物】' in cells.last.inner_text()
        assert '型号:古诗文答题模板' in cells.nth(2).inner_text()
        files = check(page, downloads, url)
        sheet = list(load_workbook(BytesIO(files['SKU明细.xlsx'])).active.values)
        assert len(sheet) == count + 1 and sheet[0][-2:] == ('款式', '型号')
        assert sheet[3][-2:] == ('电子资料网盘发货【无实物】', '古诗文答题模板')
        assert sheet[-1][1] == str(999 + count) or sheet[-1][1] == 999 + count
        assert len([k for k in files if k.startswith('SKU图/')]) == 1
    for case in ['carousel', 'duplicate']:
        files = check(page, downloads, f'{base}/{case}?dts_test=pdd')
        assert files['商品标题.txt'].decode('utf-8-sig') == TITLE
        assert [v for k, v in files.items() if k.startswith('主图/') and k.endswith('.png')] == [
            PNG[f'/{i}.png'] for i in ([16, 32, 48] if case == 'carousel' else [16])]
        assert [v for k, v in files.items() if k.startswith('详情图/') and k.endswith('.png')] == [
            PNG[f'/{i}.png'] for i in ([128] if case == 'carousel' else [])]
        assert '已合并' in page.locator('.dts-dialog-note').inner_text()
        assert '详情图/详情图_01.png → 主图/主图_01.png' in files['详情图/去重说明.txt'].decode('utf-8-sig')
        if case == 'duplicate':
            assert files['主图/去重说明.txt'].decode('utf-8-sig').count('→') == 2
    files = check(page, downloads, base + '/duplicate?dts_test=pdd', 'download-main')
    assert list(files) == ['主图_01.png', '去重说明.txt']
    for case in ['late', 'partial']:
        url = f'{base}/{case}?dts_test=pdd&goods_id=1234567'
        files = check(page, downloads, url)
        assert files['商品标题.txt'].decode('utf-8-sig') == TITLE
        assert files['主图/主图_01.png'] == PNG['/16.png']
        assert files['详情图/详情图_01.png'] == PNG['/48.png']
        assert '详情图/详情图_02.png → 主图/主图_01.png' in files['详情图/去重说明.txt'].decode('utf-8-sig')
        assert [v for k, v in files.items() if k.startswith('SKU图/')] == [PNG['/32.png']]
        assert len(files) == 6
        wb = load_workbook(BytesIO(files['SKU明细.xlsx']))
        header, first, second = list(wb['SKU明细'].values)
        assert header[1:6] == ('SKU ID', '规格组合', '价格', '优惠价', '库存')
        assert first[1:4] == ('98765432101234567', '款式:蓝色 & 白色', 9.9)
        assert first[5:] == (0, base + '/32.png', '蓝色 & 白色')
        assert second[1:4] == ('002', '款式:黑色', 12.9) and second[5] == 17
    files = check(page, downloads, base + '/empty?dts_test=pdd')
    assert '详情图' in files['打包说明.txt'].decode('utf-8-sig')
    assert not any(k.startswith('详情图/') for k in files)
    assert list(load_workbook(BytesIO(files['SKU明细.xlsx'])).active.values)[1][2] == '蓝色'
    files = check(page, downloads, base + '/fail?dts_test=pdd')
    assert files['详情图/详情图_01.png(请自行下载).txt'].decode() == base + '/404.png'
    assert not any(data == PNG['/128.png'] for data in files.values())
    files = check(page, downloads, base + '/empty?dts_test=pdd', 'download-main')
    assert files == {'主图_01.png': PNG['/16.png']}


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Fixture) as server, TemporaryDirectory() as tmp, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        downloads = Path(tmp) / 'downloads'
        downloads.mkdir()
        context = pw.chromium.launch_persistent_context(
            Path(tmp) / 'profile', headless=False, downloads_path=downloads, accept_downloads=True,
            args=['--headless=new', f'--disable-extensions-except={EXT}', f'--load-extension={EXT}'])
        try:
            run(context, downloads, f'http://127.0.0.1:{server.server_port}')
            print('PASS')
        finally:
            context.close()
            server.shutdown()
