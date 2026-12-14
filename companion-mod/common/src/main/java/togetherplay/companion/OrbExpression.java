package togetherplay.companion;

/** Visual feedback only. Never changes navigation or issues model requests. */
public final class OrbExpression {
    private String state="calm";
    private long until=0,changed=0,started=0;
    private long playfulAfter,idleAfter;
    private static final java.util.Set<String> PLAYFUL=java.util.Set.of("speechless","hurt","smirk","sideEye","hopeful");
    private String shown="calm",previous="calm";
    public record Frame(String from,String to,float mix) {}
    public void reset(){state=shown=previous="calm";until=changed=started=playfulAfter=idleAfter=0;}
    public void trigger(String next,long now){
        if(!OrbFace.known(next)||next.equals("calm")||next.equals("thinking"))return;
        if(now<until&&(state.equals(next)||OrbFace.get(state).priority()>OrbFace.get(next).priority()))return;
        if(now<until&&PLAYFUL.contains(state)&&next.equals("responding")&&now-started<1600)return;
        state=next;started=now;until=now+OrbFace.get(next).duration();
    }
    public long age(long now){return Math.max(0,now-(shown.equals("thinking")?changed:started));}
    public String state(long now,boolean thinking){if(now<until&&(OrbFace.get(state).priority()>=3||PLAYFUL.contains(state)&&now-started<1600))return state;if(thinking)return "thinking";return now<until?state:"calm";}
    public Frame frame(long now,boolean thinking,boolean reduced){String next=state(now,thinking);if(!next.equals(shown)){previous=shown;shown=next;changed=now;}float t=reduced?1:Math.min(1,Math.max(0,(now-changed)/220f));return new Frame(previous,shown,t*t*(3-2*t));}
    public void idle(long now,boolean safe,boolean resting){
        if(!safe||!resting){
            if(state.equals("daze")||!safe&&PLAYFUL.contains(state))until=0;
            return;
        }
        if(now>=until&&now>=idleAfter){trigger("daze",now);idleAfter=now+90000;}
    }
    public void ownerChat(String text,String name,long now){ownerChat(text,name,now,true);}
    public void ownerChat(String text,String name,long now,boolean safe){
        if(state.equals("daze"))until=0;
        if(!safe||text.matches("(?s).*(?:难过|不开心|伤心|害怕|生气|烦死|救命|受伤|认真|别闹|别开玩笑|不是开玩笑|哈哈不起来|不想活|不舒服|痛苦|崩溃|焦虑|抑郁|好累|不喜欢你|不可爱).*")){
            if(PLAYFUL.contains(state))until=0;
            return;
        }
        String reaction=null;
        if(text.matches("(?s).*(?:开玩笑|逗你|骗你|哈哈|嘿嘿).*")&&text.contains("不带你"))reaction="hurt";
        else if(text.matches("(?s).*(?:请你|给你|喂你|要不要|尝尝|吃点).{0,6}腐肉.*"))reaction="sideEye";
        else if(text.matches("(?s).*(?:冷笑话|故意逗你|讲个烂梗).*"))reaction="speechless";
        else if(text.matches("(?s).*(?:一起(?:去|出发|冒险|探索)|出发吧|走啦|跟我出发).*")&&!text.matches("(?s).*(?:不要|不想|不去|别|不能|不一起).*"))reaction="hopeful";
        else if(text.matches("(?s).*(?:哈哈哈|嘿嘿嘿|笑死我了|讲个笑话).*"))reaction="smirk";
        if(reaction!=null){
            if(now>=playfulAfter&&now>=until){
                trigger(reaction,now);
                playfulAfter=now+12000;
            }
            return;
        }
        if(text.matches("(?s).*(?:你(?:真|好|很|太)?可爱|好乖|喜欢你|抱抱|摸摸|贴贴|乖小球).*")&&!text.matches("(?s).*(?:不可爱|不喜欢你).*"))trigger("shy",now);
        else if(!name.isBlank()&&text.contains(name)||text.matches("(?s).*(?:你好|早安|晚安|嗨嗨).*"))trigger("wink",now);
    }
    public static double bob(String state,long now,boolean reduced){return reduced?0:Math.sin(now*.002)*OrbFace.get(state).bob();}
}
