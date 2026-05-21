public class StructureRules {
    private int maxReturns;
    private boolean allowBreak;
    private boolean allowContinue;
    private boolean allowReturnInLoops;
    private boolean allowMultipleConditionsInFor;

    public int getMaxReturns() {
        return maxReturns;
    }

    public boolean isAllowBreak() {
        return allowBreak;
    }

    public boolean isAllowContinue() {
        return allowContinue;
    }

    public boolean isAllowReturnInLoops() {
        return allowReturnInLoops;
    }

    public boolean isAllowMultipleConditionsInFor() {
        return allowMultipleConditionsInFor;
    }
}