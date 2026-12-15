package togetherplay.companion;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
abstract class VersionScrollScreen extends Screen {
    protected VersionScrollScreen(Component title){super(title);}
    // The chat draws its own backdrop before text. Screen.render would blur that text again.
    @Override public void renderBackground(net.minecraft.client.gui.GuiGraphics g,int x,int y,float partial) {}
    protected abstract boolean scrollContent(double x,double y,double delta);
    @Override public boolean mouseScrolled(double x,double y,double horizontal,double delta){
        return scrollContent(x,y,delta)||super.mouseScrolled(x,y,horizontal,delta);
    }
}
